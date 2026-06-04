'use client'

import {
  createBrowserClient as createSupabaseBrowserClient,
} from '@supabase/ssr'

function resolveUrl(value: string | undefined): string {
  if (!value) return 'http://localhost:54321'
  try {
    new URL(value)
    return value
  } catch {
    return 'http://localhost:54321'
  }
}

function resolveKey(value: string | undefined): string {
  return value && value !== 'your_supabase_anon_key' ? value : 'placeholder'
}

export function createBrowserClient() {
  return createSupabaseBrowserClient(
    resolveUrl(process.env.NEXT_PUBLIC_SUPABASE_URL),
    resolveKey(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
  )
}
