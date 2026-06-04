import { z } from 'zod'

export const responseSchema = z.object({
  message: z.string().min(20, 'Response must be at least 20 characters').max(5000, 'Response too long'),
  proposed_amount: z.number().int('Amount must be a whole number').min(100, 'Minimum amount is ₱100'),
})

export type ResponseFormValues = z.infer<typeof responseSchema>
