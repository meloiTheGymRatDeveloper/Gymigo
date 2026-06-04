import { notFound } from 'next/navigation'
import Link from 'next/link'
import { createServerClient } from '@/lib/supabase-server'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { ResponseList } from './response-list'
import { ReviewForm } from './review-form'

const STATUS_STYLES: Record<string, string> = {
  open: 'bg-green-50 text-green-700',
  in_progress: 'bg-orange-50 text-orange-700',
  completed: 'bg-blue-50 text-blue-700',
  cancelled: 'bg-gray-100 text-gray-500',
  expired: 'bg-gray-100 text-gray-500',
}

const CATEGORY_LABELS: Record<string, string> = {
  form_check: 'Form Check',
  workout_plan: 'Workout Plan',
  nutrition: 'Nutrition',
  other: 'Other',
}

export default async function ClientBountyDetailPage({
  params,
  searchParams,
}: {
  params: { id: string }
  searchParams: Record<string, string | string[] | undefined>
}) {
  const supabase = createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return notFound()

  const { data: bounty } = await supabase
    .from('bounties')
    .select('*')
    .eq('id', params.id)
    .eq('client_id', user.id)
    .single()
  if (!bounty) return notFound()

  const { data: responses } = await supabase
    .from('bounty_responses')
    .select('id, coach_id, message, proposed_amount, status, viewed_at')
    .eq('bounty_id', params.id)
    .order('created_at', { ascending: true })

  // Fetch coach names for responses
  const coachIds = Array.from(new Set((responses ?? []).map((r) => r.coach_id)))
  const { data: coachProfiles } = coachIds.length
    ? await supabase
        .from('profiles')
        .select('id, full_name')
        .in('id', coachIds)
    : { data: [] }

  const coachNameMap: Record<string, string> = {}
  for (const p of coachProfiles ?? []) {
    coachNameMap[p.id] = p.full_name
  }

  const enrichedResponses = (responses ?? []).map((r) => ({
    ...r,
    coach_name: coachNameMap[r.coach_id] ?? null,
  }))

  const hasViewedAny = enrichedResponses.some((r) => r.viewed_at !== null)

  // Check for existing review
  const { data: existingReview } = await supabase
    .from('reviews')
    .select('id')
    .eq('bounty_id', params.id)
    .eq('reviewer_id', user.id)
    .maybeSingle()

  const showReviewForm = bounty.status === 'completed' && !existingReview

  const paymentParam = Array.isArray(searchParams.payment)
    ? searchParams.payment[0]
    : searchParams.payment

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/client/bounties" className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }))}>
          &larr; Back
        </Link>
      </div>

      {paymentParam === 'success' && (
        <div className="p-3 bg-green-50 border border-green-200 rounded-lg text-green-700 text-sm">
          &#10003; Payment received! Your bounty is now complete.
        </div>
      )}
      {paymentParam === 'failed' && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
          Payment was not completed. You can try again by accepting the response below.
        </div>
      )}

      <div className="space-y-2">
        <div className="flex items-start justify-between gap-4">
          <h1 className="text-2xl font-bold">{bounty.title}</h1>
          <span className={cn('text-xs font-medium px-2.5 py-1 rounded-full shrink-0', STATUS_STYLES[bounty.status])}>
            {bounty.status.replace('_', ' ').toUpperCase()}
          </span>
        </div>
        <p className="text-sm text-muted-foreground">
          &#8369;{bounty.budget.toLocaleString()} &middot; {CATEGORY_LABELS[bounty.category] ?? bounty.category}
          {bounty.expires_at && (
            <> &middot; Expires {new Date(bounty.expires_at).toLocaleDateString()}</>
          )}
        </p>
        <p className="text-sm whitespace-pre-wrap">{bounty.description}</p>

        {bounty.media_urls && bounty.media_urls.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {bounty.media_urls.map((url: string, i: number) => (
              <a
                key={i}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-primary underline underline-offset-4"
              >
                Media {i + 1}
              </a>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-3">
        <h2 className="font-semibold">
          Responses ({enrichedResponses.length})
        </h2>
        <ResponseList
          bountyId={params.id}
          bountyStatus={bounty.status}
          responses={enrichedResponses}
          hasViewedAny={hasViewedAny}
        />
      </div>

      {showReviewForm && <ReviewForm bountyId={params.id} />}
    </div>
  )
}
