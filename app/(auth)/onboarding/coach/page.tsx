'use client'

export const dynamic = 'force-dynamic'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useForm, type Resolver } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { createBrowserClient } from '@/lib/supabase'

const optionalPositiveNumber = z.preprocess(
  (val) => (val === '' || val === undefined ? undefined : val),
  z.number().positive('Must be positive').optional(),
)

const coachOnboardingSchema = z.object({
  bio: z.string().min(20, 'Bio must be at least 20 characters'),
  location: z.string().min(2, 'Location is required'),
  years_experience: z.preprocess(
    (val) => (val === '' || val === undefined ? undefined : val),
    z.number().int().min(0, 'Cannot be negative'),
  ),
  hourly_rate: optionalPositiveNumber,
})

type CoachOnboardingValues = {
  bio: string
  location: string
  years_experience: number
  hourly_rate?: number
}

export default function CoachOnboardingPage() {
  const router = useRouter()
  const supabase = createBrowserClient()
  const [serverError, setServerError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CoachOnboardingValues>({
    resolver: zodResolver(coachOnboardingSchema) as Resolver<CoachOnboardingValues>,
  })

  async function onSubmit(values: CoachOnboardingValues) {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      setServerError('Session expired. Please sign in again.')
      return
    }

    const { error: insertError } = await supabase.from('coach_profiles').insert({
      id: user.id,
      bio: values.bio,
      location: values.location,
      years_experience: values.years_experience,
      hourly_rate: values.hourly_rate || null,
      specializations: [],
      certifications: [],
      is_verified: false,
      rating: 0,
      review_count: 0,
    })

    if (insertError) {
      setServerError(insertError.message)
      return
    }

    const { error: updateError } = await supabase
      .from('profiles')
      .update({ onboarding_complete: true })
      .eq('id', user.id)

    if (updateError) {
      setServerError(updateError.message)
      return
    }

    router.push('/coach/dashboard')
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Set up your coach profile</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Clients will see this when you respond to their bounties.
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1">
            <Label htmlFor="bio">Bio</Label>
            <Textarea
              id="bio"
              rows={4}
              placeholder="Tell clients about yourself and your coaching style…"
              {...register('bio')}
            />
            {errors.bio && (
              <p className="text-xs text-red-500">{errors.bio.message}</p>
            )}
          </div>

          <div className="space-y-1">
            <Label htmlFor="location">Location</Label>
            <Input id="location" placeholder="e.g. Makati City" {...register('location')} />
            {errors.location && (
              <p className="text-xs text-red-500">{errors.location.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label htmlFor="years_experience">Years of Experience</Label>
              <Input
                id="years_experience"
                type="number"
                min={0}
                placeholder="3"
                {...register('years_experience')}
              />
              {errors.years_experience && (
                <p className="text-xs text-red-500">{errors.years_experience.message}</p>
              )}
            </div>
            <div className="space-y-1">
              <Label htmlFor="hourly_rate">Hourly Rate (₱)</Label>
              <Input
                id="hourly_rate"
                type="number"
                placeholder="Optional"
                {...register('hourly_rate')}
              />
            </div>
          </div>

          {serverError && <p className="text-sm text-red-500">{serverError}</p>}

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? 'Saving…' : 'Complete Setup'}
          </Button>
        </form>
      </div>
    </div>
  )
}
