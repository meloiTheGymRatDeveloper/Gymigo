import { createServerClient } from '@/lib/supabase-server'

export default async function ClientDashboardPage() {
  const supabase = createServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { data: profile } = user
    ? await supabase.from('profiles').select('full_name').eq('id', user.id).single()
    : { data: null }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">
        Welcome back{profile?.full_name ? `, ${profile.full_name}` : ''}!
      </h1>
      <p className="text-muted-foreground">
        Your client dashboard — coming in Phase 2.
      </p>
    </div>
  )
}
