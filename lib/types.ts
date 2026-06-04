export interface Profile {
  id: string
  email: string
  full_name: string
  avatar_url: string | null
  role: 'coach' | 'client' | 'admin'
  onboarding_complete: boolean
  created_at: string
  updated_at: string
}

export interface Coach {
  id: string
  bio: string
  specializations: string[]
  certifications: string[]
  years_experience: number
  location: string
  hourly_rate: number | null
  is_verified: boolean
  rating: number
  review_count: number
}

export interface Client {
  id: string
  date_of_birth: string | null
  gender: string | null
  height_cm: number | null
  weight_kg: number | null
  goals: string[]
  fitness_level: 'beginner' | 'intermediate' | 'advanced'
  gym_name: string | null
  gym_location: string | null
  training_schedule: string[]
}

export type AppUser =
  | (Profile & { role: 'coach'; coach_profile: Coach })
  | (Profile & { role: 'client'; client_profile: Client })
  | (Profile & { role: 'admin' })

export type BountyCategory = 'form_check' | 'workout_plan' | 'nutrition' | 'other'
export type BountyStatus = 'open' | 'in_progress' | 'completed' | 'cancelled'

export interface Bounty {
  id: string
  client_id: string
  title: string
  description: string
  category: BountyCategory
  budget: number
  status: BountyStatus
  media_urls: string[]
  accepted_response_id: string | null
  expires_at: string | null
  payment_link_id: string | null
  payment_reference: string | null
  created_at: string
  updated_at: string
}

export interface BountyResponse {
  id: string
  bounty_id: string
  coach_id: string
  message: string
  proposed_amount: number
  status: 'pending' | 'accepted' | 'rejected'
  viewed_at: string | null
  created_at: string
}

export interface CoachingPackage {
  id: string
  coach_id: string
  title: string
  description: string
  duration_weeks: number
  sessions_per_week: number
  price: number
  features: string[]
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface Message {
  id: string
  sender_id: string
  receiver_id: string
  content: string
  is_read: boolean
  created_at: string
}

export interface Review {
  id: string
  reviewer_id: string
  reviewee_id: string
  bounty_id: string | null
  package_id: string | null
  rating: 1 | 2 | 3 | 4 | 5
  comment: string | null
  created_at: string
}
