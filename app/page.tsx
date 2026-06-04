import Link from 'next/link'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export default function LandingPage() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-6 p-8 text-center">
      <h1 className="text-4xl font-bold">Gymigo</h1>
      <p className="text-lg text-muted-foreground max-w-md">
        Connect with certified fitness coaches in the Philippines. Post a bounty, get expert advice, crush your goals.
      </p>
      <div className="flex gap-4">
        <Link href="/register" className={cn(buttonVariants())}>
          Get Started
        </Link>
        <Link href="/login" className={cn(buttonVariants({ variant: 'outline' }))}>
          Sign In
        </Link>
      </div>
    </main>
  )
}
