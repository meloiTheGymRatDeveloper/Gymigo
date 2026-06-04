import Link from 'next/link'
import { createServerClient } from '@/lib/supabase-server'
import { Button } from '@/components/ui/button'
import { ShieldCheck } from 'lucide-react'

export default async function AdminLayout({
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
      <header className="border-b bg-slate-900 text-white">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link href="/admin/dashboard" className="flex items-center gap-2 font-bold">
            <ShieldCheck className="h-5 w-5" />
            Gymigo Admin
          </Link>
          <div className="flex items-center gap-3">
            <span className="text-sm text-slate-400 hidden md:block">
              {profile?.full_name}
            </span>
            <form action="/auth/signout" method="post">
              <Button variant="ghost" size="sm" type="submit" className="text-white hover:text-white hover:bg-slate-800">
                Sign out
              </Button>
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
