'use server'

import { revalidatePath } from 'next/cache'
import { createServerClient } from '@/lib/supabase-server'
import { reviewSchema } from '@/lib/validators/review'

export async function submitReview(
  bountyId: string,
  rating: number,
  comment: string | null
): Promise<{ error: string | null }> {
  const supabase = createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const { data: bounty } = await supabase
    .from('bounties')
    .select('client_id, status, accepted_response_id')
    .eq('id', bountyId)
    .single()
  if (!bounty || bounty.client_id !== user.id) return { error: 'Bounty not found' }
  if (bounty.status !== 'completed') return { error: 'Bounty is not completed' }
  if (!bounty.accepted_response_id) return { error: 'No accepted response found' }

  const validated = reviewSchema.safeParse({ rating, comment: comment ?? undefined })
  if (!validated.success) return { error: validated.error.issues[0].message }

  const { data: response } = await supabase
    .from('bounty_responses')
    .select('coach_id')
    .eq('id', bounty.accepted_response_id)
    .single()
  if (!response) return { error: 'Response not found' }

  const { data: existing } = await supabase
    .from('reviews')
    .select('id')
    .eq('bounty_id', bountyId)
    .eq('reviewer_id', user.id)
    .maybeSingle()
  if (existing) return { error: 'You have already reviewed this bounty' }

  const { error: insertError } = await supabase.from('reviews').insert({
    reviewer_id: user.id,
    reviewee_id: response.coach_id,
    bounty_id: bountyId,
    package_id: null,
    rating,
    comment,
  })
  if (insertError) return { error: insertError.message }

  const { data: allReviews } = await supabase
    .from('reviews')
    .select('rating')
    .eq('reviewee_id', response.coach_id)
  if (allReviews && allReviews.length > 0) {
    const avg = allReviews.reduce((sum, r) => sum + r.rating, 0) / allReviews.length
    await supabase
      .from('coach_profiles')
      .update({
        rating: Math.round(avg * 10) / 10,
        review_count: allReviews.length,
      })
      .eq('id', response.coach_id)
  }

  revalidatePath(`/client/bounties/${bountyId}`)
  return { error: null }
}
