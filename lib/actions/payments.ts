'use server'

import { revalidatePath } from 'next/cache'
import { createServerClient } from '@/lib/supabase-server'

export async function acceptAndPay(
  bountyId: string,
  responseId: string
): Promise<{ error: string | null; checkoutUrl: string | null }> {
  const supabase = createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated', checkoutUrl: null }

  const { data: bounty } = await supabase
    .from('bounties')
    .select('client_id, status, title')
    .eq('id', bountyId)
    .single()
  if (!bounty || bounty.client_id !== user.id) {
    return { error: 'Bounty not found', checkoutUrl: null }
  }
  if (bounty.status !== 'open') {
    return { error: 'Bounty is not open', checkoutUrl: null }
  }

  const { data: response } = await supabase
    .from('bounty_responses')
    .select('id, proposed_amount')
    .eq('id', responseId)
    .eq('bounty_id', bountyId)
    .single()
  if (!response) return { error: 'Response not found', checkoutUrl: null }

  // Atomically claim the bounty before calling PayMongo — prevents double-charge
  const { data: claimedRows } = await supabase
    .from('bounties')
    .update({ status: 'in_progress', accepted_response_id: responseId })
    .eq('id', bountyId)
    .eq('status', 'open')
    .select('id')

  if (!claimedRows || claimedRows.length === 0) {
    return { error: 'Bounty is already being processed', checkoutUrl: null }
  }

  const secretKey = process.env.PAYMONGO_SECRET_KEY!
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL!
  const amountInCentavos = response.proposed_amount * 100

  const paymongoRes = await fetch('https://api.paymongo.com/v1/links', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Basic ${Buffer.from(`${secretKey}:`).toString('base64')}`,
    },
    body: JSON.stringify({
      data: {
        attributes: {
          amount: amountInCentavos,
          description: `Gymigo bounty: ${bounty.title}`,
          remarks: `bounty_id:${bountyId}`,
          redirect: {
            success: `${siteUrl}/client/bounties/${bountyId}?payment=success`,
            failed: `${siteUrl}/client/bounties/${bountyId}?payment=failed`,
          },
        },
      },
    }),
  })

  if (!paymongoRes.ok) {
    // Revert bounty to open if PayMongo fails
    await supabase
      .from('bounties')
      .update({ status: 'open', accepted_response_id: null })
      .eq('id', bountyId)
    const err = await paymongoRes.json().catch(() => null)
    return {
      error: err?.errors?.[0]?.detail ?? 'Payment provider error. Try again.',
      checkoutUrl: null,
    }
  }

  const paymongoData = await paymongoRes.json()
  const linkId: string = paymongoData.data.id
  const checkoutUrl: string = paymongoData.data.attributes.checkout_url

  await supabase
    .from('bounties')
    .update({ payment_link_id: linkId })
    .eq('id', bountyId)

  await supabase
    .from('bounty_responses')
    .update({ status: 'accepted' })
    .eq('id', responseId)

  await supabase
    .from('bounty_responses')
    .update({ status: 'rejected' })
    .eq('bounty_id', bountyId)
    .neq('id', responseId)

  revalidatePath(`/client/bounties/${bountyId}`)
  return { error: null, checkoutUrl }
}
