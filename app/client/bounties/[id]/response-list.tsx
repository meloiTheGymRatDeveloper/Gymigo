'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { markResponseViewed } from '@/lib/actions/responses'
import { acceptAndPay } from '@/lib/actions/payments'
import { cancelBounty } from '@/lib/actions/bounties'

type Response = {
  id: string
  coach_id: string
  message: string
  proposed_amount: number
  status: 'pending' | 'accepted' | 'rejected'
  viewed_at: string | null
  coach_name: string | null
}

type Props = {
  bountyId: string
  bountyStatus: string
  responses: Response[]
  hasViewedAny: boolean
}

export function ResponseList({ bountyId, bountyStatus, responses, hasViewedAny }: Props) {
  const router = useRouter()
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  async function handleExpand(responseId: string, alreadyViewed: boolean) {
    setExpandedId((prev) => (prev === responseId ? null : responseId))
    if (!alreadyViewed) {
      await markResponseViewed(responseId)
    }
  }

  async function handleAcceptAndPay(responseId: string) {
    setActionError(null)
    startTransition(async () => {
      const result = await acceptAndPay(bountyId, responseId)
      if (result.error) {
        setActionError(result.error)
        return
      }
      if (result.checkoutUrl) {
        window.location.href = result.checkoutUrl
      }
    })
  }

  async function handleCancel() {
    setActionError(null)
    startTransition(async () => {
      const result = await cancelBounty(bountyId)
      if (result.error) {
        setActionError(result.error)
        return
      }
      router.push('/client/bounties')
    })
  }

  if (!responses.length) {
    return (
      <div className="space-y-4">
        <p className="text-muted-foreground text-sm">No responses yet. Check back soon.</p>
        {bountyStatus === 'open' && !hasViewedAny && (
          <Button
            variant="destructive"
            size="sm"
            onClick={handleCancel}
            disabled={isPending}
          >
            {isPending ? 'Cancelling…' : 'Cancel Bounty'}
          </Button>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {actionError && <p className="text-sm text-red-500">{actionError}</p>}

      {responses.map((response) => {
        const isExpanded = expandedId === response.id
        const statusColor =
          response.status === 'accepted'
            ? 'text-blue-600'
            : response.status === 'rejected'
            ? 'text-gray-400'
            : 'text-green-600'

        return (
          <div key={response.id} className="border rounded-lg overflow-hidden">
            <button
              type="button"
              className="w-full flex items-center justify-between p-4 text-left hover:bg-muted/50 transition-colors"
              onClick={() => handleExpand(response.id, response.viewed_at !== null)}
            >
              <div>
                <p className="font-medium text-sm">
                  {response.coach_name ?? 'Coach'}{' '}
                  {!response.viewed_at && (
                    <span className="text-xs bg-primary/10 text-primary px-1.5 py-0.5 rounded ml-1">New</span>
                  )}
                </p>
                <p className="text-sm text-muted-foreground">₱{response.proposed_amount.toLocaleString()}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className={`text-xs font-medium ${statusColor}`}>
                  {response.status.toUpperCase()}
                </span>
                <span className="text-muted-foreground text-xs">{isExpanded ? '▲' : '▼'}</span>
              </div>
            </button>

            {isExpanded && (
              <div className="px-4 pb-4 space-y-3 border-t">
                <p className="text-sm whitespace-pre-wrap mt-3">{response.message}</p>
                {bountyStatus === 'open' && response.status === 'pending' && (
                  <Button
                    onClick={() => handleAcceptAndPay(response.id)}
                    disabled={isPending}
                    className="w-full sm:w-auto"
                  >
                    {isPending ? 'Processing…' : `Accept & Pay ₱${response.proposed_amount.toLocaleString()}`}
                  </Button>
                )}
              </div>
            )}
          </div>
        )
      })}

      {bountyStatus === 'open' && (
        <div className="pt-2">
          {hasViewedAny ? (
            <p className="text-xs text-muted-foreground">
              &#9888; You can&apos;t cancel this bounty after reading a coach&apos;s response.
            </p>
          ) : (
            <Button
              variant="destructive"
              size="sm"
              onClick={handleCancel}
              disabled={isPending}
            >
              {isPending ? 'Cancelling…' : 'Cancel Bounty'}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
