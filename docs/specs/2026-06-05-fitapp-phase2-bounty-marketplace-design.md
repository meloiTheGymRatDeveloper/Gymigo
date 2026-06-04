# Gymigo / fitapp — Phase 2: Bounty Marketplace Design

**Date:** 2026-06-05
**Phase:** 2 of 7 — Bounty Marketplace
**Status:** Approved

---

## Product Overview

Phase 2 builds the core bounty marketplace: clients post fitness help requests with a PHP budget, coaches browse and respond with advice plus a proposed amount, clients review responses and pay the coach directly via PayMongo.

**Phase 2 scope:** Bounty CRUD, coach responses, PayMongo direct payment (no escrow), media uploads via Supabase Storage, post-payment reviews.

---

## Stack Additions

| Layer | Addition |
|-------|----------|
| Payments | PayMongo Payment Links API |
| File storage | Supabase Storage (`bounty-media` bucket) |
| Mutations | Next.js 14 Server Actions |

**New environment variables:**
```
PAYMONGO_SECRET_KEY=          # server-only — create payment links
PAYMONGO_WEBHOOK_SECRET=      # server-only — verify webhook signatures
NEXT_PUBLIC_SITE_URL=         # e.g. http://localhost:3000 in dev
```

---

## Data Model

### Updated TypeScript Interfaces (`lib/types.ts`)

Add two fields to `Bounty`:

```typescript
interface Bounty {
  id: string
  client_id: string
  title: string
  description: string
  category: BountyCategory
  budget: number                      // in PHP (₱)
  status: BountyStatus
  media_urls: string[]
  accepted_response_id: string | null
  expires_at: string | null
  payment_link_id: string | null      // NEW — PayMongo payment link ID
  payment_reference: string | null    // NEW — PayMongo reference after payment confirmed
  created_at: string
  updated_at: string
}
```

Add one field to `BountyResponse`:

```typescript
interface BountyResponse {
  id: string
  bounty_id: string
  coach_id: string
  message: string
  proposed_amount: number
  status: 'pending' | 'accepted' | 'rejected'
  viewed_at: string | null            // NEW — set server-side on first client view
  created_at: string
}
```

### Supabase Tables

| Table | Notes |
|-------|-------|
| `bounties` | Matches updated `Bounty` interface |
| `bounty_responses` | Matches updated `BountyResponse` interface |
| `reviews` | Matches existing `Review` interface (no changes) |

### Supabase Storage

- **Bucket:** `bounty-media` (public)
- Files uploaded during bounty creation; stored with UUID-based paths (e.g. `{user_id}/{uuid}.mp4`)
- URLs stored in `bounty.media_urls[]`
- Public bucket — no signed URLs needed; UUID paths provide effective obscurity

---

## Bounty Lifecycle

```
OPEN
  ↓  client accepts a response
IN_PROGRESS  (awaiting PayMongo payment confirmation)
  ↓  PayMongo webhook confirms payment
COMPLETED  (review prompt shown to client)

Side exits from OPEN only:
  → CANCELLED   client cancels (only if no response has been viewed yet)
  → EXPIRED     expires_at has passed and no response was accepted (auto)
```

### Anti-Fraud: View-Locked Cancellation

A client cannot cancel a bounty once they have opened any coach response. This prevents clients from reading advice and cancelling without paying.

- `BountyResponse.viewed_at` is set server-side via the `markResponseViewed` Server Action on the client's first open of that response
- If any response on a bounty has `viewed_at != null`, the cancel button is hidden and replaced with: *"You can't cancel this bounty after reading a coach's response."*

### Response Side Effects on Accept

When a client accepts a response:
1. Accepted response → `status: 'accepted'`
2. All other responses → `status: 'rejected'`
3. Bounty → `status: 'in_progress'`
4. PayMongo payment link created, `payment_link_id` saved to bounty
5. Client redirected to PayMongo hosted checkout

### Response Visibility

Responses are **private** — a coach can only see their own response to a bounty. The client sees all responses.

---

## Pages

### Client Portal

| Page | Route | Description |
|------|-------|-------------|
| My Bounties | `/client/bounties` | List of client's own bounties with status badges |
| Post Bounty | `/client/bounties/new` | Form: title, category, description, budget, expires_at, media upload |
| Bounty Detail | `/client/bounties/[id]` | View bounty + all responses; accept + pay; review prompt when completed |

### Coach Portal

| Page | Route | Description |
|------|-------|-------------|
| Browse Bounties | `/coach/bounties` | List of open bounties filterable by category and budget |
| Bounty Detail | `/coach/bounties/[id]` | View bounty + submit response (message + proposed amount) |

---

## Server Actions (`lib/actions/`)

### `bounties.ts`
- `createBounty(formData)` — validates input, uploads media to Supabase Storage, inserts bounty row
- `cancelBounty(bountyId)` — verifies ownership + no viewed responses, sets status `cancelled`

### `responses.ts`
- `submitResponse(bountyId, formData)` — verifies coach role + bounty is open + no existing response, inserts response row
- `markResponseViewed(responseId)` — verifies client owns the bounty, sets `viewed_at = now()` if null

### `payments.ts`
- `acceptAndPay(bountyId, responseId)` — verifies ownership + bounty is open; marks response accepted, others rejected, bounty `in_progress`; calls PayMongo `/v1/links`; saves `payment_link_id`; returns checkout URL for redirect

### `reviews.ts`
- `submitReview(bountyId, rating, comment)` — verifies client owns the bounty + status is `completed` + no existing review, inserts review row; updates `coach_profiles.rating` and `review_count`

---

## API Route: PayMongo Webhook

**`app/api/paymongo/webhook/route.ts`**

1. Read raw body and `paymongo-signature` header
2. Verify HMAC signature using `PAYMONGO_WEBHOOK_SECRET`
3. If invalid signature → return 400
4. If `event.type === 'payment.paid'` → read `metadata.bounty_id`
5. Update bounty: `status = 'completed'`, `payment_reference = event.data.id`
6. Return 200

PayMongo retries webhooks on non-2xx responses, so the handler must be idempotent (safe to receive the same event twice).

---

## PayMongo Payment Flow

```
Client clicks "Accept & Pay"
  → Server Action: acceptAndPay(bountyId, responseId)
    → Supabase: mark response accepted, others rejected, bounty → in_progress
    → PayMongo POST /v1/links { amount, description, metadata: { bounty_id, response_id } }
    → Supabase: save payment_link_id on bounty
    → return checkout_url to client
  → Client redirected to PayMongo hosted checkout (GCash, Maya, credit card)
  → Client pays
  → PayMongo POST /api/paymongo/webhook
    → Verify signature
    → Supabase: bounty → completed, save payment_reference
  → PayMongo redirects client to /client/bounties/[id]?payment=success
  → Page shows review prompt
```

PayMongo amount is in **centavos** (multiply PHP amount × 100).

> **Note on "direct payment":** In Phase 2, payment is collected into Gymigo's PayMongo merchant account — not wired directly to the coach's bank. The coach receives their payout manually or via PayMongo Connect (deferred to a later phase). The "direct" decision from design means no escrow hold — payment is captured immediately rather than held pending delivery confirmation.

---

## Validators (`lib/validators/`)

### `bounty.ts`
```typescript
const bountySchema = z.object({
  title: z.string().min(5).max(100),
  description: z.string().min(20).max(2000),
  category: z.enum(['form_check', 'workout_plan', 'nutrition', 'other']),
  budget: z.number().int().min(100).max(50000),     // ₱100–₱50,000
  expires_at: z.string().datetime().optional(),
})
```

### `response.ts`
```typescript
const responseSchema = z.object({
  message: z.string().min(20).max(5000),
  proposed_amount: z.number().int().min(100),
})
```

### `review.ts`
```typescript
const reviewSchema = z.object({
  rating: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  comment: z.string().max(1000).optional(),
})
```

---

## File Map

```
fitapp/
├── .env.local                                      add 3 new vars
├── lib/
│   ├── types.ts                                    add payment_link_id, payment_reference, viewed_at
│   ├── actions/
│   │   ├── bounties.ts                             NEW
│   │   ├── responses.ts                            NEW
│   │   ├── payments.ts                             NEW
│   │   └── reviews.ts                              NEW
│   └── validators/
│       ├── bounty.ts                               NEW
│       ├── response.ts                             NEW
│       └── review.ts                               NEW
├── app/
│   ├── api/
│   │   └── paymongo/
│   │       └── webhook/route.ts                    NEW
│   ├── client/
│   │   └── bounties/
│   │       ├── page.tsx                            REPLACE stub
│   │       ├── new/page.tsx                        NEW
│   │       └── [id]/page.tsx                       NEW
│   └── coach/
│       └── bounties/
│           ├── page.tsx                            REPLACE stub
│           └── [id]/page.tsx                       NEW
```

---

## Out of Scope for Phase 2

- PayMongo payouts to coaches (requires coach KYC + PayMongo Connect — deferred)
- Dispute / refund flow
- Bounty editing after posting
- Coach seeing response count on a bounty before responding
- Push notifications when a new response arrives
- Direct messaging (Phase 4)

---

## Future Phases

| Phase | Focus |
|-------|-------|
| 3 | Coaching packages + progress tracking |
| 4 | Direct messaging |
| 5 | Group coaching |
| 6 | Community groups |
| 7 | Gym buddy finder |
