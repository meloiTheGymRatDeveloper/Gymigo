import Link from 'next/link'
import { createServerClient } from '@/lib/supabase-server'
import { cn } from '@/lib/utils'

const CATEGORIES = [
  { value: '', label: 'All Categories' },
  { value: 'form_check', label: 'Form Check' },
  { value: 'workout_plan', label: 'Workout Plan' },
  { value: 'nutrition', label: 'Nutrition' },
  { value: 'other', label: 'Other' },
]

const CATEGORY_LABELS: Record<string, string> = {
  form_check: 'Form Check',
  workout_plan: 'Workout Plan',
  nutrition: 'Nutrition',
  other: 'Other',
}

export default async function CoachBountiesPage({
  searchParams,
}: {
  searchParams: { category?: string; max_budget?: string }
}) {
  const supabase = createServerClient()
  const { data: { user } } = await supabase.auth.getUser()

  let query = supabase
    .from('bounties')
    .select('id, title, category, budget, created_at, expires_at, client_id')
    .eq('status', 'open')
    .order('created_at', { ascending: false })

  if (searchParams.category) {
    query = query.eq('category', searchParams.category)
  }
  if (searchParams.max_budget) {
    const maxBudget = parseInt(searchParams.max_budget, 10)
    if (!isNaN(maxBudget)) query = query.lte('budget', maxBudget)
  }

  const { data: bounties } = await query

  // Check which bounties this coach has already responded to
  const { data: myResponses } = user
    ? await supabase
        .from('bounty_responses')
        .select('bounty_id')
        .eq('coach_id', user.id)
    : { data: [] }

  const respondedIds = new Set((myResponses ?? []).map((r: { bounty_id: string }) => r.bounty_id))

  const selectedCategory = searchParams.category ?? ''

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Browse Bounties</h1>

      {/* Filters */}
      <form method="GET" className="flex flex-wrap gap-3">
        <select
          name="category"
          defaultValue={selectedCategory}
          className="h-8 rounded-lg border border-border bg-background px-2.5 text-sm"
        >
          {CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>{c.label}</option>
          ))}
        </select>
        <input
          type="number"
          name="max_budget"
          placeholder="Max budget (₱)"
          defaultValue={searchParams.max_budget ?? ''}
          min={100}
          className="h-8 w-36 rounded-lg border border-border bg-background px-2.5 text-sm"
        />
        <button
          type="submit"
          className="h-8 px-3 rounded-lg border border-border bg-background text-sm hover:bg-muted transition-colors"
        >
          Filter
        </button>
        {(selectedCategory || searchParams.max_budget) && (
          <Link href="/coach/bounties" className="h-8 px-3 rounded-lg text-sm text-muted-foreground hover:text-foreground flex items-center">
            Clear
          </Link>
        )}
      </form>

      {!bounties?.length ? (
        <p className="text-muted-foreground text-sm">No open bounties matching your filters.</p>
      ) : (
        <div className="space-y-3">
          {bounties.map((bounty) => {
            const hasResponded = respondedIds.has(bounty.id)
            return (
              <Link
                key={bounty.id}
                href={`/coach/bounties/${bounty.id}`}
                className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-medium">{bounty.title}</p>
                    {hasResponded && (
                      <span className="text-xs bg-orange-50 text-orange-700 px-1.5 py-0.5 rounded">
                        Responded
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground mt-0.5">
                    ₱{bounty.budget.toLocaleString()} &middot; {CATEGORY_LABELS[bounty.category] ?? bounty.category}
                    {bounty.expires_at && (
                      <> &middot; Expires {new Date(bounty.expires_at).toLocaleDateString()}</>
                    )}
                  </p>
                </div>
                <span className="text-xs text-muted-foreground">→</span>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
