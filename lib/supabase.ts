'use client'

import {
  createBrowserClient as createSupabaseBrowserClient,
} from '@supabase/ssr'

export function createBrowserClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  const resolvedUrl = (!url || url.startsWith('your_')) ? 'http://localhost:54321' : url
  const resolvedKey = (!key || key.startsWith('your_')) ? 'placeholder' : key
  return createSupabaseBrowserClient(resolvedUrl, resolvedKey)
}
