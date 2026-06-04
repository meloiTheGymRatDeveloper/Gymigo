'use server'

import { revalidatePath } from 'next/cache'
import { createServerClient } from '@/lib/supabase-server'
import { responseSchema } from '@/lib/validators/response'

export async function submitResponse(data: {
  bountyId: string
  message: string
  proposed_amount: number
}): Promise<{ error: string | null }> {
  const supabase = createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()
  if (!profile || profile.role !== 'coach') return { error: 'Only coaches can respond to bounties' }

  const { data: bounty } = await supabase
    .from('bounties')
    .select('status')
    .eq('id', data.bountyId)
    .single()
  if (!bounty || bounty.status !== 'open') return { error: 'Bounty is not accepting responses' }

  const { data: existing } = await supabase
    .from('bounty_responses')
    .select('id')
    .eq('bounty_id', data.bountyId)
    .eq('coach_id', user.id)
    .maybeSingle()
  if (existing) return { error: 'You have already responded to this bounty' }

  const validated = responseSchema.safeParse({
    message: data.message,
    proposed_amount: data.proposed_amount,
  })
  if (!validated.success) return { error: validated.error.issues[0].message }

  const { error } = await supabase.from('bounty_responses').insert({
    bounty_id: data.bountyId,
    coach_id: user.id,
    message: data.message,
    proposed_amount: data.proposed_amount,
    status: 'pending',
    viewed_at: null,
  })

  if (error) return { error: error.message }
  revalidatePath(`/coach/bounties/${data.bountyId}`)
  return { error: null }
}

export async function markResponseViewed(
  responseId: string
): Promise<{ error: string | null }> {
  const supabase = createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const { data: response } = await supabase
    .from('bounty_responses')
    .select('bounty_id, viewed_at')
    .eq('id', responseId)
    .single()
  if (!response) return { error: 'Response not found' }

  if (response.viewed_at !== null) return { error: null }

  const { data: bounty } = await supabase
    .from('bounties')
    .select('client_id')
    .eq('id', response.bounty_id)
    .single()
  if (!bounty || bounty.client_id !== user.id) return { error: 'Not authorized' }

  const { error } = await supabase
    .from('bounty_responses')
    .update({ viewed_at: new Date().toISOString() })
    .eq('id', responseId)

  if (error) return { error: error.message }
  return { error: null }
}
