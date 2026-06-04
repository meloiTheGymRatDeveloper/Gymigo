import Link from 'next/link'
import { createServerClient } from '@/lib/supabase-server'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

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

export default async function ClientBountiesPage() {
  const supabase = createServerClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: bounties } = user
    ? await supabase
        .from('bounties')
        .select('id, title, category, budget, status, created_at')
        .eq('client_id', user.id)
        .order('created_at', { ascending: false })
    : { data: [] }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">My Bounties</h1>
        <Link href="/client/bounties/new" className={cn(buttonVariants())}>
          + Post Bounty
        </Link>
      </div>

      {!bounties?.length ? (
        <p className="text-muted-foreground">
          You haven&apos;t posted any bounties yet.{' '}
          <Link href="/client/bounties/new" className="underline underline-offset-4 hover:text-primary">
            Post your first one
          </Link>
          .
        </p>
      ) : (
        <div className="space-y-3">
          {bounties.map((bounty) => (
            <Link
              key={bounty.id}
              href={`/client/bounties/${bounty.id}`}
              className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors"
            >
              <div>
                <p className="font-medium">{bounty.title}</p>
                <p className="text-sm text-muted-foreground mt-0.5">
                  ₱{bounty.budget.toLocaleString()} &middot; {CATEGORY_LABELS[bounty.category] ?? bounty.category}
                </p>
              </div>
              <span className={cn('text-xs font-medium px-2.5 py-1 rounded-full', STATUS_STYLES[bounty.status])}>
                {bounty.status.replace('_', ' ').toUpperCase()}
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
