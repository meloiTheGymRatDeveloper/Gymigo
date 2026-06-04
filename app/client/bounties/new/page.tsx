'use client'

export const dynamic = 'force-dynamic'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { createBrowserClient } from '@/lib/supabase'
import { createBounty } from '@/lib/actions/bounties'

const CATEGORIES = [
  { value: 'form_check', label: 'Form Check' },
  { value: 'workout_plan', label: 'Workout Plan' },
  { value: 'nutrition', label: 'Nutrition' },
  { value: 'other', label: 'Other' },
] as const

const formSchema = z.object({
  title: z.string().min(5, 'At least 5 characters').max(100),
  description: z.string().min(20, 'At least 20 characters').max(2000),
  category: z.enum(['form_check', 'workout_plan', 'nutrition', 'other']),
  budget: z.preprocess(
    (val) => (val === '' || val === undefined ? undefined : Number(val)),
    z.number().int().min(100, 'Minimum ₱100').max(50000, 'Maximum ₱50,000')
  ),
  expires_at: z.string().optional(),
})

type FormValues = {
  title: string
  description: string
  category: 'form_check' | 'workout_plan' | 'nutrition' | 'other'
  budget: number
  expires_at?: string
}

export default function PostBountyPage() {
  const router = useRouter()
  const supabase = createBrowserClient()
  const [serverError, setServerError] = useState<string | null>(null)
  const [mediaFiles, setMediaFiles] = useState<File[]>([])
  const [uploading, setUploading] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema) as unknown as import('react-hook-form').Resolver<FormValues>,
    defaultValues: { category: 'form_check' },
  })

  async function uploadMedia(files: File[], userId: string): Promise<string[]> {
    const urls: string[] = []
    for (const file of files) {
      const ext = file.name.split('.').pop()
      const path = `${userId}/${crypto.randomUUID()}.${ext}`
      const { error } = await supabase.storage
        .from('bounty-media')
        .upload(path, file, { upsert: false })
      if (error) throw new Error(`Upload failed: ${error.message}`)
      const { data: urlData } = supabase.storage.from('bounty-media').getPublicUrl(path)
      urls.push(urlData.publicUrl)
    }
    return urls
  }

  async function onSubmit(values: FormValues) {
    setServerError(null)
    setUploading(mediaFiles.length > 0)

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      setServerError('Session expired. Please sign in again.')
      return
    }

    let mediaUrls: string[] = []
    try {
      mediaUrls = await uploadMedia(mediaFiles, user.id)
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Media upload failed')
      setUploading(false)
      return
    }
    setUploading(false)

    const result = await createBounty({
      title: values.title,
      description: values.description,
      category: values.category,
      budget: values.budget,
      expires_at: values.expires_at ? new Date(values.expires_at).toISOString() : null,
      media_urls: mediaUrls,
    })

    if (result.error) {
      setServerError(result.error)
      return
    }

    router.push('/client/bounties')
  }

  return (
    <div className="max-w-xl space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/client/bounties" className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }))}>
          ← Back
        </Link>
        <h1 className="text-2xl font-bold">Post a Bounty</h1>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-1">
          <Label htmlFor="title">Title</Label>
          <Input id="title" placeholder="e.g. Fix my squat form" {...register('title')} />
          {errors.title && <p className="text-xs text-red-500">{errors.title.message}</p>}
        </div>

        <div className="space-y-1">
          <Label htmlFor="category">Category</Label>
          <select
            id="category"
            className="w-full h-8 rounded-lg border border-border bg-background px-2.5 text-sm"
            {...register('category')}
          >
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>
          {errors.category && <p className="text-xs text-red-500">{errors.category.message}</p>}
        </div>

        <div className="space-y-1">
          <Label htmlFor="description">Description</Label>
          <Textarea
            id="description"
            rows={4}
            placeholder="Describe what you need help with in detail…"
            {...register('description')}
          />
          {errors.description && <p className="text-xs text-red-500">{errors.description.message}</p>}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <Label htmlFor="budget">Budget (₱)</Label>
            <Input id="budget" type="number" min={100} placeholder="500" {...register('budget')} />
            {errors.budget && <p className="text-xs text-red-500">{errors.budget.message}</p>}
          </div>
          <div className="space-y-1">
            <Label htmlFor="expires_at">Expires (optional)</Label>
            <Input id="expires_at" type="datetime-local" {...register('expires_at')} />
          </div>
        </div>

        <div className="space-y-1">
          <Label>Attach Media (optional)</Label>
          <input
            type="file"
            accept="image/*,video/*"
            multiple
            className="block w-full text-sm text-muted-foreground file:mr-4 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:bg-muted file:text-foreground"
            onChange={(e) => setMediaFiles(Array.from(e.target.files ?? []))}
          />
          {mediaFiles.length > 0 && (
            <p className="text-xs text-muted-foreground">{mediaFiles.length} file(s) selected</p>
          )}
        </div>

        {serverError && <p className="text-sm text-red-500">{serverError}</p>}

        <Button type="submit" className="w-full" disabled={isSubmitting || uploading}>
          {uploading ? 'Uploading media…' : isSubmitting ? 'Posting…' : 'Post Bounty'}
        </Button>
      </form>
    </div>
  )
}
