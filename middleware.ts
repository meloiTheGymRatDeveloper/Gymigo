import { NextRequest, NextResponse } from 'next/server'
import { createMiddlewareClient } from '@/lib/supabase-server'

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  const response = NextResponse.next({ request })
  const supabase = createMiddlewareClient(request, response)

  const {
    data: { user },
  } = await supabase.auth.getUser()

  // Always allow OAuth callback routes through
  if (pathname.startsWith('/auth/')) return response

  // Landing page: always accessible
  if (pathname === '/') return response

  // Unauthenticated users: allow login/register, redirect everything else
  if (!user) {
    if (pathname === '/login' || pathname === '/register') return response
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }

  // Authenticated: query profile to determine role
  const { data: profile } = await supabase
    .from('profiles')
    .select('role, onboarding_complete')
    .eq('id', user.id)
    .single()

  // No profile row yet — brand-new Facebook OAuth user, let them finish register
  if (!profile) {
    if (pathname === '/register') return response
    const url = request.nextUrl.clone()
    url.pathname = '/register'
    return NextResponse.redirect(url)
  }

  const { role, onboarding_complete } = profile

  // Redirect logged-in users away from login/register to their portal
  if (pathname === '/login' || pathname === '/register') {
    const url = request.nextUrl.clone()
    url.pathname = `/${role}/dashboard`
    return NextResponse.redirect(url)
  }

  // Onboarding incomplete — send to the role-specific onboarding page
  if (!onboarding_complete) {
    const correctOnboarding = `/onboarding/${role}`
    if (pathname !== correctOnboarding) {
      const url = request.nextUrl.clone()
      url.pathname = correctOnboarding
      return NextResponse.redirect(url)
    }
    return response
  }

  // Onboarding complete — bounce away from onboarding pages
  if (pathname.startsWith('/onboarding/')) {
    const url = request.nextUrl.clone()
    url.pathname = `/${role}/dashboard`
    return NextResponse.redirect(url)
  }

  // Enforce portal boundaries (coach can't visit /client/*, etc.)
  const portals = ['client', 'coach', 'admin'] as const
  for (const portal of portals) {
    if ((pathname.startsWith(`/${portal}/`) || pathname === `/${portal}`) && role !== portal) {
      const url = request.nextUrl.clone()
      url.pathname = `/${role}/dashboard`
      return NextResponse.redirect(url)
    }
  }

  return response
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
