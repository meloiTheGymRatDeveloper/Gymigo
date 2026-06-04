'use client'

export const dynamic = 'force-dynamic'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { SupabaseClient } from '@supabase/supabase-js'

const registerSchema = z.object({
  full_name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Enter a valid email'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  role: z.enum(['coach', 'client']),
})

type RegisterValues = z.infer<typeof registerSchema>

export default function RegisterPage() {
  const router = useRouter()
  const [serverError, setServerError] = useState<string | null>(null)
  const [supabase, setSupabase] = useState<SupabaseClient | null>(null)

  useEffect(() => {
    import('@/lib/supabase').then(({ createBrowserClient }) => {
      setSupabase(createBrowserClient())
    })
  }, [])

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { role: 'client' },
  })

  const selectedRole = watch('role')

  async function onSubmit(values: RegisterValues) {
    if (!supabase) return
    setServerError(null)

    const { data, error: signUpError } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
    })

    if (signUpError || !data.user) {
      setServerError(signUpError?.message ?? 'Sign up failed')
      return
    }

    const { error: profileError } = await supabase.from('profiles').insert({
      id: data.user.id,
      email: values.email,
      full_name: values.full_name,
      avatar_url: null,
      role: values.role,
      onboarding_complete: false,
    })

    if (profileError) {
      setServerError(profileError.message)
      return
    }

    router.push(`/onboarding/${values.role}`)
  }

  async function signUpWithFacebook() {
    if (!supabase) return
    await supabase.auth.signInWithOAuth({
      provider: 'facebook',
      options: {
        redirectTo: `${window.location.origin}/auth/callback?state=${selectedRole}`,
      },
    })
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold">Create your account</h1>
          <p className="text-sm text-muted-foreground mt-1">Join the Gymigo community</p>
        </div>

        {/* Role selector */}
        <div className="flex gap-2">
          <Button
            type="button"
            variant={selectedRole === 'client' ? 'default' : 'outline'}
            className="flex-1"
            onClick={() => setValue('role', 'client')}
          >
            I&apos;m a Client
          </Button>
          <Button
            type="button"
            variant={selectedRole === 'coach' ? 'default' : 'outline'}
            className="flex-1"
            onClick={() => setValue('role', 'coach')}
          >
            I&apos;m a Coach
          </Button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <input type="hidden" {...register('role')} />

          <div className="space-y-1">
            <Label htmlFor="full_name">Full Name</Label>
            <Input id="full_name" autoComplete="name" {...register('full_name')} />
            {errors.full_name && (
              <p className="text-xs text-red-500">{errors.full_name.message}</p>
            )}
          </div>

          <div className="space-y-1">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" autoComplete="email" {...register('email')} />
            {errors.email && (
              <p className="text-xs text-red-500">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-1">
            <Label htmlFor="password">Password</Label>
            <Input id="password" type="password" autoComplete="new-password" {...register('password')} />
            {errors.password && (
              <p className="text-xs text-red-500">{errors.password.message}</p>
            )}
          </div>

          {serverError && <p className="text-sm text-red-500">{serverError}</p>}

          <Button type="submit" className="w-full" disabled={isSubmitting || !supabase}>
            {isSubmitting ? 'Creating account…' : 'Create account'}
          </Button>
        </form>

        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-background px-2 text-muted-foreground">or</span>
          </div>
        </div>

        <Button variant="outline" className="w-full" onClick={signUpWithFacebook} disabled={!supabase}>
          Continue with Facebook as {selectedRole === 'coach' ? 'Coach' : 'Client'}
        </Button>

        <p className="text-center text-sm text-muted-foreground">
          Already have an account?{' '}
          <Link href="/login" className="underline underline-offset-4 hover:text-primary">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  )
}
