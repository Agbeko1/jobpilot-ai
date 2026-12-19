# JobPilot AI

AI-powered job-search platform: CV tailoring, cover letters, ATS checks, interview prep, a job board and an application tracker.

Built with Next.js 16 (App Router), Supabase (Postgres, Auth, Row Level Security), Tailwind CSS 4 and TypeScript.

## What's in this build (Stage 2: foundation)

| Area | Status |
| --- | --- |
| Database schema for every feature, with Row Level Security on every table | Done, tested (61 checks) |
| Credit ledger: reserve, capture, release and grant, idempotent, never negative | Done, tested |
| Sign-up with email confirmation, sign-in, sign-out, password reset | Done |
| Session refresh and route protection (`proxy.ts`) | Done |
| Onboarding (7 questions, optional ones skippable) | Done |
| Dashboard on real data, with empty states | Done |
| Find jobs: search, country and date filters, job detail | Done (JobPilot-posted jobs) |
| Admin: post, edit, publish and unpublish jobs, with an audit log | Done |
| Homepage, privacy and terms drafts, 404 and error pages | Done |
| AI features, CV upload, tracker UI | Stage 3 and 5 |
| Paystack billing | Stage 4 |
| Adzuna and Jooble job feeds | Later stage |

## 1. Prerequisites

- Node.js 20.9 or newer
- A Supabase project (free tier is fine for development)
- Optional, for database tests: PostgreSQL 15+ client and server (`psql`, `initdb`)

## 2. Install

```bash
npm install
cp .env.example .env.local
```

Fill in `.env.local`:

| Variable | Where to find it |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` locally; your domain in production |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase › Project Settings › API |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase › Project Settings › API Keys › Publishable key |
| `SUPABASE_SECRET_KEY` | Supabase › Project Settings › API Keys › Secret key. **Server only. Never commit it.** |

## 3. Set up the database

Apply the migrations in `supabase/migrations/` in filename order. Either:

- **Supabase CLI:** `npx supabase link --project-ref <ref>` then `npx supabase db push`, or
- **SQL Editor:** paste each file's contents in order and run it.

The migrations create every table, switch on Row Level Security, add the credit-ledger functions, seed credit costs and two inactive plans, and add a trigger that gives each new user a profile and 10 free credits.

## 4. Configure Supabase Auth

In Supabase › Authentication:

1. **URL Configuration:** set Site URL to `NEXT_PUBLIC_SITE_URL`. Add `http://localhost:3000/**` and your production URL followed by `/**` to Redirect URLs.
2. **Sign In / Providers › Email:** keep "Confirm email" on.
3. **Email templates:** nothing to change. The app works with Supabase's default templates: links go through `/auth/callback`. These links only work in the browser where the person signed up or asked for the reset; the app explains this if someone opens one elsewhere.
4. Before launch, set up custom SMTP (Authentication › Emails › SMTP). The built-in sender is rate-limited and meant for testing only. With SMTP on, you can edit the templates and, for links that work on any device, point them at `/auth/confirm`:
   - Confirm signup: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/onboarding`
   - Reset password: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password`

## 5. Run it

```bash
npm run dev
```

Open http://localhost:3000, create an account, confirm your email, and complete onboarding.

## 6. Make yourself an admin

After signing up, open `supabase/scripts/make-admin.sql`, put in your email, and run it in the SQL Editor. Refresh the app: **Admin › Job posts** appears in the sidebar.

Admin access is checked in the database (`is_admin()` and RLS), never from anything the browser sends.

## 7. Checks

```bash
npm run typecheck   # TypeScript
npm run lint        # ESLint
npm run build       # production build
```

Database tests run the migrations on a throwaway local Postgres database with a small stand-in for Supabase Auth, then test two users' isolation, credit-ledger rules, admin-only job posting and account deletion:

```bash
PGHOST=localhost PGPORT=5432 PGUSER=postgres npm run test:db
```

They run twice: once with no default table grants and once with Supabase's legacy default grants, and both must pass. Never point them at your Supabase project.

## Security notes

- Every table has Row Level Security. Users can read and write only their own rows. Billing, credit and audit tables are read-only to users.
- Credits move only through server-only database functions, each keyed by an idempotency key, so retries can't double-charge or double-grant.
- `SUPABASE_SECRET_KEY` bypasses RLS. It is imported only in `lib/supabase/admin.ts`, which is marked `server-only`.
- Redirects after login accept only same-site paths.
- Job apply links must be `https://`; the database rejects anything else.

## Project layout

```
app/
  (auth)/         login, register, forgot and reset password, auth actions
  (app)/          signed-in pages with sidebar: dashboard, jobs
  (legal)/        privacy, terms
  admin/          admin layout and job posts
  auth/           email-link and OAuth callbacks
  onboarding/     first-run questions
components/       shared UI
lib/              Supabase clients, auth helpers, formatting, countries
supabase/
  migrations/     SQL migrations (apply in order)
  scripts/        one-off admin scripts
tests/db/         database security tests
proxy.ts          session refresh and route protection (Next.js 16)
```

## Troubleshooting

- **"Missing or invalid environment variables"**: check `.env.local` against `.env.example`, then restart `npm run dev`.
- **Confirmation link sends you to sign in**: you probably opened it in a different browser from the one you signed up in. Your email is still confirmed, so just sign in.
- **Signed in but redirected to onboarding**: answer the required questions; the dashboard opens once onboarding is saved.
- **Admin menu missing**: run `make-admin.sql` with the exact email you signed up with, then refresh.
