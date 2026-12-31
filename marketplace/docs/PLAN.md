# Marketplace plan

## 1. Architecture
One Next.js 15 application (App Router) on PostgreSQL. Start as a modular monolith; split services only when load requires it.

Browser → middleware (locale) → server components (reads) / server actions (writes: validate, authorise, rate limit) → Drizzle → PostgreSQL

| Concern | Now | Later |
|---|---|---|
| Auth | Own database sessions (hashed tokens), bcrypt, TOTP + recovery codes | Google, Apple, phone OTP (need provider accounts) |
| Email | Resend API | Queued with retries |
| Files | Local disk or S3-compatible, served through a permission-checked route; images re-encoded; ClamAV for PDFs | Signed URLs if traffic needs it |
| Real time | not built | WebSocket service (needs a long-running host, not plain Vercel functions) + Redis |
| Search | SQL ILIKE | PostgreSQL full text, then Meilisearch |
| Payments | not built | Provider-hosted checkout, signed idempotent webhooks, double-entry ledger |

Changes from the requested stack: **Drizzle instead of Prisma** (Prisma's engine download was blocked in the build environment), **own session auth instead of Auth.js**, **hand-written components instead of shadcn/ui** (fewer dependencies). Each can be revisited now, while the code is small.

## 2. Folders
    src/app/[locale]/   pages (en, ar)
    src/components/     shared UI
    src/lib/            auth, actions, crypto, email, rate limit, i18n, content
    src/db/             schema, client, migrate, seed
    drizzle/            SQL migrations
    tests/              browser tests

## 3. Database (src/db/schema.ts is the source of truth)
- users 1—n user_roles, sessions, auth_tokens, verification_records
- users 1—1 freelancer_profiles, client_profiles; users n—n skills via freelancer_skills
- companies n—n users via company_members
- projects (client) 1—n proposals, invitations; n—n skills via project_skills
- services 1—n service_packages, service_addons; orders point to a package
- contracts come from exactly one proposal or order; 1—n milestones, tasks, reviews, disputes, payments
- conversations n—n users via conversation_members; 1—n messages
- transactions: append-only signed entries grouped by group_id; audit_logs is append-only too

Rules: money in integer minor units with a currency; one active proposal per freelancer per project; one review per author per contract. Tables for later phases are a first draft and will change through migrations.

Still to decide before Phase 4: ledger balancing enforcement, retention periods, price snapshots on orders.

## 4. Design system
Navy #101828, blue #2563EB, accent #38BDF8, background #F8FAFC, card #FFFFFF, text #111827 / #667085, success #15803D (darkened from #16A34A for text contrast), error #DC2626. Inter and Cairo, self-hosted. Radius 0.6–0.9rem, subtle shadow, 44px touch targets, logical CSS properties for RTL, dark mode tokens. Classes live in src/app/globals.css.

## 5. Roadmap
1. **Foundation** (built): see README.
2. **Marketplace** (built): file storage, portfolio, public profiles, project posting, search, proposals. Still needed before public use: reporting and moderation of public content.
3. **Hiring:** messaging, invitations, contracts, workspaces, milestones, tasks.
4. **Money:** choose a provider first. Confirm in writing that it supports marketplace split payments, payouts to Egyptian freelancers and your legal setup. Candidates to evaluate (not yet researched): Paymob, Fawry, Kashier. Then ledger, withdrawals, fees, reviews, plans.
5. **Admin and security:** admin dashboard, moderation, disputes, fraud checks, backups, security review.
6. **Launch:** SEO, referrals, analytics, support desk, load testing.

Start the business and legal questions (company registration, payment licensing, data protection, terms) now; they can block Phase 4.
