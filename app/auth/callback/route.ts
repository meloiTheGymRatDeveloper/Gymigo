import { createServerClient } from '@/lib/supabase-server'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const rawState = searchParams.get('state')
  const state: 'coach' | 'client' | null = rawState === 'coach' || rawState === 'client' ? rawState : null

  if (!code) {
    return NextResponse.redirect(new URL('/login?error=missing_code', origin))
  }

  const supabase = createServerClient()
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
    // Brand-new user — must have come via register page with a role in state
    if (!state) {
      // Came from login page with no role selected; send back to register
      return NextResponse.redirect(new URL('/register?error=complete_registration', origin))
    }
    // Create profile with the selected role
    const { error: profileError } = await supabase.from('profiles').insert({
      id: user.id,
      email: user.email ?? '',
      full_name: user.user_metadata?.full_name ?? '',
      avatar_url: user.user_metadata?.avatar_url ?? null,
      role: state,
      onboarding_complete: false,
    })

    if (profileError) {
      return NextResponse.redirect(new URL('/login?error=profile_create_failed', origin))
    }

    return NextResponse.redirect(new URL(`/onboarding/${state}`, origin))
  }

  // Returning user — redirect to onboarding if incomplete, otherwise portal
  if (!existingProfile.onboarding_complete) {
    return NextResponse.redirect(new URL(`/onboarding/${existingProfile.role}`, origin))
  }
  return NextResponse.redirect(new URL(`/${existingProfile.role}/dashboard`, origin))
}
