import { z } from 'zod'

export const bountySchema = z.object({
  title: z.string().min(5, 'Title must be at least 5 characters').max(100, 'Title too long'),
  description: z.string().min(20, 'Description must be at least 20 characters').max(2000, 'Description too long'),
  category: z.enum(['form_check', 'workout_plan', 'nutrition', 'other']),
  budget: z.number().int('Budget must be a whole number').min(100, 'Minimum budget is ₱100').max(50000, 'Maximum budget is ₱50,000'),
  expires_at: z.string().datetime({ message: 'Invalid date format' }).optional(),
})

export type BountyFormValues = z.infer<typeof bountySchema>
