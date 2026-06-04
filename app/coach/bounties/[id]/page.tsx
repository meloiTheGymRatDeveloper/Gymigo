import { notFound } from 'next/navigation'
import Link from 'next/link'
import { createServerClient } from '@/lib/supabase-server'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { ResponseForm } from './response-form'

const CATEGORY_LABELS: Record<string, string> = {
  form_check: 'Form Check',
  workout_plan: 'Workout Plan',
  nutrition: 'Nutrition',
  other: 'Other',
}

const STATUS_STYLES: Record<string, string> = {
  open: 'bg-green-50 text-green-700',
  in_progress: 'bg-orange-50 text-orange-700',
  completed: 'bg-blue-50 text-blue-700',
  cancelled: 'bg-gray-100 text-gray-500',
  expired: 'bg-gray-100 text-gray-500',
}

export default async function CoachBountyDetailPage({
  params,
}: {
  params: { id: string }
}) {
  const supabase = createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return notFound()

  const { data: bounty } = await supabase
    .from('bounties')
    .select('id, title, description, category, budget, status, media_urls, expires_at, created_at')
    .eq('id', params.id)
    .single()
  if (!bounty) return notFound()

  // Fetch coach's own response (private — coaches only see their own)
  const { data: myResponse } = await supabase
    .from('bounty_responses')
    .select('id, message, proposed_amount, status, created_at')
    .eq('bounty_id', params.id)
    .eq('coach_id', user.id)
    .maybeSingle()

  // Allow viewing only if bounty is open, or if coach has a response on it
  if (bounty.status !== 'open' && !myResponse) return notFound()

  const canRespond = bounty.status === 'open' && !myResponse

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/coach/bounties" className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }))}>
          ← Back
        </Link>
      </div>

      <div className="space-y-2">
        <div className="flex items-start justify-between gap-4">
          <h1 className="text-2xl font-bold">{bounty.title}</h1>
          <span className={cn('text-xs font-medium px-2.5 py-1 rounded-full shrink-0', STATUS_STYLES[bounty.status])}>
            {bounty.status.replace('_', ' ').toUpperCase()}
          </span>
        </div>
        <p className="text-sm text-muted-foreground">
          ₱{bounty.budget.toLocaleString()} budget &middot; {CATEGORY_LABELS[bounty.category] ?? bounty.category}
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
                View Media {i + 1}
              </a>
            ))}
          </div>
        )}
      </div>

      {myResponse && (
        <div className="border rounded-lg p-4 space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">Your Response</h3>
            <span className={cn(
              'text-xs font-medium px-2 py-0.5 rounded-full',
              myResponse.status === 'accepted' ? 'bg-blue-50 text-blue-700' :
              myResponse.status === 'rejected' ? 'bg-gray-100 text-gray-500' :
              'bg-green-50 text-green-700'
            )}>
              {myResponse.status.toUpperCase()}
            </span>
          </div>
          <p className="text-sm text-muted-foreground">₱{myResponse.proposed_amount.toLocaleString()}</p>
          <p className="text-sm whitespace-pre-wrap">{myResponse.message}</p>
          {myResponse.status === 'accepted' && (
            <p className="text-sm text-blue-600 font-medium">
              🎉 Your response was accepted! The client is processing payment.
            </p>
          )}
        </div>
      )}

      {canRespond && (
        <ResponseForm bountyId={params.id} suggestedBudget={bounty.budget} />
      )}

      {!canRespond && !myResponse && bounty.status !== 'open' && (
        <p className="text-sm text-muted-foreground">
          This bounty is no longer accepting responses.
        </p>
      )}
    </div>
  )
}
