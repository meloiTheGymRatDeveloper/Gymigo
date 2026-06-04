import crypto from 'crypto'
import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase-server'

function verifySignature(rawBody: string, signatureHeader: string, secret: string): boolean {
  // PayMongo signature format: "t={timestamp},te={test_hmac},li={live_hmac}"
  const parts: Record<string, string> = {}
  signatureHeader.split(',').forEach((part) => {
    const [key, value] = part.split('=')
    if (key && value) parts[key] = value
  })

  const timestamp = parts['t']
  if (!timestamp) return false

  const signedPayload = `${timestamp}.${rawBody}`
  const expected = crypto
    .createHmac('sha256', secret)
    .update(signedPayload)
    .digest('hex')

  return parts['te'] === expected || parts['li'] === expected
}

export async function POST(request: NextRequest) {
  const rawBody = await request.text()
  const signatureHeader = request.headers.get('paymongo-signature') ?? ''
  const webhookSecret = process.env.PAYMONGO_WEBHOOK_SECRET!

  if (!verifySignature(rawBody, signatureHeader, webhookSecret)) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
  }

  let event: Record<string, unknown>
  try {
    event = JSON.parse(rawBody)
  } catch (e) {
    void e
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const eventType = (event as { data?: { attributes?: { type?: string } } })
    ?.data?.attributes?.type
  if (eventType !== 'payment.paid') {
    return NextResponse.json({ received: true })
  }

  // Extract the payment link ID from the payment source
  const payment = (event as {
    data?: {
      attributes?: {
        data?: {
          id?: string
          attributes?: {
            source?: { id?: string; type?: string }
          }
        }
      }
    }
  })?.data?.attributes?.data

  const paymentId = payment?.id
  const sourceId = payment?.attributes?.source?.id

  if (!sourceId) {
    return NextResponse.json({ received: true })
  }

  const supabase = createServerClient()
  const { error } = await supabase
    .from('bounties')
    .update({
      status: 'completed',
      payment_reference: paymentId ?? null,
    })
    .eq('payment_link_id', sourceId)
    .eq('status', 'in_progress') // idempotency: only update if still in_progress

  if (error) {
    console.error('Webhook DB error:', error.message)
    return NextResponse.json({ error: 'Database error' }, { status: 500 })
  }

  return NextResponse.json({ received: true })
}
