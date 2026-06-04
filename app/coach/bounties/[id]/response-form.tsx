'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useForm, type Resolver } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { submitResponse } from '@/lib/actions/responses'

const formSchema = z.object({
  message: z.string().min(20, 'At least 20 characters').max(5000),
  proposed_amount: z.preprocess(
    (val) => (val === '' || val === undefined ? undefined : Number(val)),
    z.number().int().min(100, 'Minimum ₱100')
  ),
})

type FormValues = {
  message: string
  proposed_amount: number
}

type Props = {
  bountyId: string
  suggestedBudget: number
}

export function ResponseForm({ bountyId, suggestedBudget }: Props) {
  const router = useRouter()
  const [serverError, setServerError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema) as unknown as Resolver<FormValues>,
    defaultValues: { proposed_amount: suggestedBudget },
  })

  async function onSubmit(values: FormValues) {
    setServerError(null)
    const result = await submitResponse({
      bountyId,
      message: values.message,
      proposed_amount: values.proposed_amount,
    })
    if (result.error) {
      setServerError(result.error)
      return
    }
    router.refresh()
  }

  return (
    <div className="border rounded-lg p-4 space-y-4">
      <h3 className="font-semibold">Submit Your Response</h3>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-1">
          <Label htmlFor="message">Your advice / plan</Label>
          <Textarea
            id="message"
            rows={6}
            placeholder="Write your detailed response here. This is what the client will receive — make it thorough and actionable."
            {...register('message')}
          />
          {errors.message && <p className="text-xs text-red-500">{errors.message.message}</p>}
        </div>

        <div className="space-y-1">
          <Label htmlFor="proposed_amount">Your price (₱)</Label>
          <Input
            id="proposed_amount"
            type="number"
            min={100}
            {...register('proposed_amount')}
          />
          <p className="text-xs text-muted-foreground">Client&apos;s budget: ₱{suggestedBudget.toLocaleString()}</p>
          {errors.proposed_amount && (
            <p className="text-xs text-red-500">{errors.proposed_amount.message}</p>
          )}
        </div>

        {serverError && <p className="text-sm text-red-500">{serverError}</p>}

        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Submitting…' : 'Submit Response'}
        </Button>
      </form>
    </div>
  )
}
