import { z } from 'zod'

export const reviewSchema = z.object({
  rating: z.union([
    z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)
  ]),
  comment: z.string().max(1000, 'Comment too long').optional(),
})

export type ReviewFormValues = z.infer<typeof reviewSchema>
