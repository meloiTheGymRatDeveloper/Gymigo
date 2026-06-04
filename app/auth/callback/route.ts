import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const role = (searchParams.get('state') ?? 'client') as 'coach' | 'client'

  if (!code) {
    return NextResponse.redirect(new URL('/login?error=missing_code', origin))
  }

  const cookieStore = cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          )
        },
      },
    }
  )

  const { data, error } = await supabase.auth.exchangeCodeForSession(code)

  if (error || !data.user) {
    return NextResponse.redirect(new URL('/login?error=oauth_failed', origin))
  }

  const { user } = data

  // Check whether a profile already exists (returning user)
  const { data: existingProfile } = await supabase
    .from('profiles')
    .select('id, onboarding_complete, role')
    .eq('id', user.id)
    .single()

  if (!existingProfile) {
    // First-time Facebook login — create the profile row
    await supabase.from('profiles').insert({
      id: user.id,
      email: user.email ?? '',
      full_name: user.user_metadata?.full_name ?? '',
      avatar_url: user.user_metadata?.avatar_url ?? null,
      role,
      onboarding_complete: false,
    })
    return NextResponse.redirect(new URL(`/onboarding/${role}`, origin))
  }

  // Returning user — middleware will handle redirect to correct portal
  return NextResponse.redirect(new URL(`/${existingProfile.role}/dashboard`, origin))
}
