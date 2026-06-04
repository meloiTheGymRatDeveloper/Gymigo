'use server'

import { revalidatePath } from 'next/cache'
import { createServerClient } from '@/lib/supabase-server'
import { bountySchema } from '@/lib/validators/bounty'
import type { BountyCategory } from '@/lib/types'

export async function createBounty(data: {
  title: string
  description: string
  category: BountyCategory
  budget: number
  expires_at: string | null
  media_urls: string[]
}): Promise<{ error: string | null; bountyId: string | null }> {
  const supabase = createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated', bountyId: null }

  const validated = bountySchema.safeParse({
    title: data.title,
    description: data.description,
    category: data.category,
    budget: data.budget,
    expires_at: data.expires_at ?? undefined,
  })
  if (!validated.success) {
    return { error: validated.error.issues[0].message, bountyId: null }
  }

  const { data: bounty, error } = await supabase
    .from('bounties')
    .insert({
      client_id: user.id,
      title: validated.data.title,
      description: validated.data.description,
      category: validated.data.category,
      budget: validated.data.budget,
      status: 'open',
      media_urls: data.media_urls,       // media_urls is not in the schema, keep as data.*
      accepted_response_id: null,
      expires_at: validated.data.expires_at ?? data.expires_at,  // schema has expires_at as optional string
      payment_link_id: null,
      payment_reference: null,
    })
    .select('id')
    .single()

  if (error) return { error: error.message, bountyId: null }
  revalidatePath('/client/bounties')
  return { error: null, bountyId: bounty.id }
}

export async function cancelBounty(
  bountyId: string
): Promise<{ error: string | null }> {
  const supabase = createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const { data: bounty } = await supabase
    .from('bounties')
    .select('client_id, status')
    .eq('id', bountyId)
    .single()
  if (!bounty || bounty.client_id !== user.id) return { error: 'Bounty not found' }
  if (bounty.status !== 'open') return { error: 'Only open bounties can be cancelled' }

  const { data: viewedResponses } = await supabase
    .from('bounty_responses')
    .select('id')
    .eq('bounty_id', bountyId)
    .not('viewed_at', 'is', null)
    .limit(1)

  if (viewedResponses && viewedResponses.length > 0) {
    return { error: "You can't cancel this bounty after reading a coach's response." }
  }

  const { error } = await supabase
    .from('bounties')
    .update({ status: 'cancelled' })
    .eq('id', bountyId)

  if (error) return { error: error.message }
  revalidatePath('/client/bounties')
  return { error: null }
}
