'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { submitReview } from '@/lib/actions/reviews'

type Props = {
  bountyId: string
}

export function ReviewForm({ bountyId }: Props) {
  const [rating, setRating] = useState<number>(0)
  const [comment, setComment] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit() {
    if (rating === 0) {
      setError('Please select a star rating.')
      return
    }
    setError(null)
    setSubmitting(true)
    const result = await submitReview(bountyId, rating, comment || null)
    setSubmitting(false)
    if (result.error) {
      setError(result.error)
      return
    }
    setSubmitted(true)
  }

  if (submitted) {
    return (
      <div className="p-4 border rounded-lg bg-green-50 text-green-700 text-sm">
        &#10003; Review submitted. Thank you!
      </div>
    )
  }

  return (
    <div className="border rounded-lg p-4 space-y-3">
      <h3 className="font-semibold">Leave a Review</h3>

      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            onClick={() => setRating(star)}
            className={`text-2xl transition-colors ${star <= rating ? 'text-yellow-400' : 'text-gray-300 hover:text-yellow-200'}`}
          >
            &#9733;
          </button>
        ))}
      </div>

      <Textarea
        placeholder="Optional comment…"
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        rows={3}
        maxLength={1000}
      />

      {error && <p className="text-sm text-red-500">{error}</p>}

      <Button onClick={handleSubmit} disabled={submitting || rating === 0}>
        {submitting ? 'Submitting…' : 'Submit Review'}
      </Button>
    </div>
  )
}
