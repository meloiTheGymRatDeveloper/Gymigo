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
import { createBrowserClient } from '@/lib/supabase'

const FITNESS_LEVELS = ['beginner', 'intermediate', 'advanced'] as const

const optionalPositiveNumber = z.preprocess(
  (val) => (val === '' || val === undefined ? undefined : val),
  z.number().positive('Must be positive').optional(),
)

const clientOnboardingSchema = z.object({
  date_of_birth: z.string().optional(),
  gender: z.string().optional(),
  height_cm: optionalPositiveNumber,
  weight_kg: optionalPositiveNumber,
  fitness_level: z.enum(FITNESS_LEVELS),
  gym_name: z.string().optional(),
  gym_location: z.string().optional(),
})

type ClientOnboardingValues = {
  date_of_birth?: string
  gender?: string
  height_cm?: number
  weight_kg?: number
  fitness_level: 'beginner' | 'intermediate' | 'advanced'
  gym_name?: string
  gym_location?: string
}

export default function ClientOnboardingPage() {
  const router = useRouter()
  const supabase = createBrowserClient()
  const [serverError, setServerError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ClientOnboardingValues>({
    resolver: zodResolver(clientOnboardingSchema) as Resolver<ClientOnboardingValues>,
    defaultValues: { fitness_level: 'beginner' },
  })

  async function onSubmit(values: ClientOnboardingValues) {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      setServerError('Session expired. Please sign in again.')
      return
    }

    const { error: insertError } = await supabase.from('client_profiles').insert({
      id: user.id,
      date_of_birth: values.date_of_birth || null,
      gender: values.gender || null,
      height_cm: values.height_cm || null,
      weight_kg: values.weight_kg || null,
      fitness_level: values.fitness_level,
      goals: [],
      gym_name: values.gym_name || null,
      gym_location: values.gym_location || null,
      training_schedule: [],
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

    router.push('/client/dashboard')
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Tell us about yourself</h1>
          <p className="text-sm text-muted-foreground mt-1">
            This helps coaches understand your needs.
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label htmlFor="date_of_birth">Date of Birth</Label>
              <Input id="date_of_birth" type="date" {...register('date_of_birth')} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="gender">Gender</Label>
              <Input id="gender" placeholder="e.g. Male" {...register('gender')} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label htmlFor="height_cm">Height (cm)</Label>
              <Input id="height_cm" type="number" placeholder="170" {...register('height_cm')} />
              {errors.height_cm && (
                <p className="text-xs text-red-500">{errors.height_cm.message as string}</p>
              )}
            </div>
            <div className="space-y-1">
              <Label htmlFor="weight_kg">Weight (kg)</Label>
              <Input id="weight_kg" type="number" placeholder="65" {...register('weight_kg')} />
              {errors.weight_kg && (
                <p className="text-xs text-red-500">{errors.weight_kg.message as string}</p>
              )}
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="fitness_level">Fitness Level</Label>
            <select
              id="fitness_level"
              {...register('fitness_level')}
              className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm"
            >
              {FITNESS_LEVELS.map((level) => (
                <option key={level} value={level}>
                  {level.charAt(0).toUpperCase() + level.slice(1)}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <Label htmlFor="gym_name">Gym Name</Label>
            <Input id="gym_name" placeholder="e.g. Anytime Fitness BGC" {...register('gym_name')} />
          </div>

          <div className="space-y-1">
            <Label htmlFor="gym_location">Gym Location</Label>
            <Input id="gym_location" placeholder="e.g. Taguig City" {...register('gym_location')} />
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
