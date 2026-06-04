import Link from 'next/link'
import { createServerClient } from '@/lib/supabase-server'
import { Button } from '@/components/ui/button'
import { Dumbbell } from 'lucide-react'

export default async function ClientLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = createServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { data: profile } = user
    ? await supabase
        .from('profiles')
        .select('full_name')
        .eq('id', user.id)
        .single()
    : { data: null }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link href="/client/dashboard" className="flex items-center gap-2 font-bold">
            <Dumbbell className="h-5 w-5" />
            Gymigo
          </Link>
          <nav className="hidden md:flex items-center gap-6 text-sm">
            <Link href="/client/dashboard" className="hover:text-primary">Dashboard</Link>
            <Link href="/client/bounties" className="hover:text-primary">My Bounties</Link>
            <Link href="/client/coaches" className="hover:text-primary">Find Coaches</Link>
            <Link href="/client/packages" className="hover:text-primary">Packages</Link>
          </nav>
          <div className="flex items-center gap-3">
            <span className="text-sm text-muted-foreground hidden md:block">
              {profile?.full_name}
            </span>
            <form action="/auth/signout" method="post">
              <Button variant="ghost" size="sm" type="submit">Sign out</Button>
            </form>
          </div>
        </div>
      </header>
      <main className="flex-1 max-w-6xl mx-auto w-full px-4 py-8">
        {children}
      </main>
    </div>
  )
}
