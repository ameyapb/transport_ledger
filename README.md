# Manifest Ledger

A real, hosted re-implementation of the Manifest Ledger POC: a trucking/tanker transport business's ledger covering daily loading entries, statement of bills, bill generation (IOCL Runsheet and Toll bills), document expiry tracking, and a unified trash.

The app is gated behind Supabase Auth with role-based access. Every feature that soft-deletes keeps a `deletedAt` timestamp, and the only hard-delete path in the app is an Admin-gated permanent purge from Trash.

See [CLAUDE.md](CLAUDE.md) for project conventions, [docs/manifest-ledger-spec.md](docs/manifest-ledger-spec.md) for the business logic spec, and [docs/implementation-roadmap.md](docs/implementation-roadmap.md) for the phased build history.

## Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router) + React 19 + TypeScript |
| Database / Auth | Supabase (Postgres + Supabase Auth) |
| Hosting | Vercel |
| UI | shadcn/ui + Tailwind CSS v4 |
| Tests | Vitest + React Testing Library |

## Prerequisites

- **Node.js 20.9 or later** (the minimum required by Next.js 16). Check with `node --version`.
- **npm** (bundled with Node). The repo uses `package-lock.json`.
- A **[Supabase](https://supabase.com) project** (the free tier is enough).
- Optionally the **[Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started)** for applying the schema from the command line.
- A **[Vercel](https://vercel.com) account** for deployment.

## Quick start

```bash
git clone <repo-url>
cd transport_ledger
npm install
npm run dev
```

Before `npm run dev` works you need a Supabase project and a `.env.local` file with two keys - see [Supabase setup](#supabase-setup) and [Environment variables](#environment-variables).

Open [http://localhost:3000](http://localhost:3000). You will be redirected to `/login` until a user exists (see [First user](#first-user)).

## Supabase setup

### 1. Create the project

1. In the [Supabase dashboard](https://supabase.com/dashboard), create a new project. Pick a region close to your users and save the database password somewhere safe.
2. Wait for provisioning to finish (about two minutes).

### 2. Apply the database schema

The schema lives in a **single master migration file**, [supabase/migrations/0001_phase1_shipments_and_config.sql](supabase/migrations/0001_phase1_shipments_and_config.sql). Pre-production, this file is edited in place rather than adding new migration files (see [CLAUDE.md](CLAUDE.md) → Database Migrations).

It creates every table (`shipments`, config lists, `profiles`, `doc_partitions` / `doc_columns` / `doc_rows`, `bill_option_pools`, `runsheet_bills`, `toll_bills`, `statement_of_bills`, `app_settings`), the `current_user_role()` helper, the row-level-security policies for every role, and the POC's seed data (document partitions and their columns, starter product and loading-party lists, bill option pools, `warn_days = 30`).

**Option A - Supabase CLI (recommended):**

```bash
supabase login
supabase link --project-ref <your-project-ref>   # ref is in Project Settings > General
supabase db push
```

`supabase db push` applies every file in `supabase/migrations/` that has not run yet.

**Option B - dashboard SQL editor (no CLI):**

1. Open the project's **SQL Editor**.
2. Paste the entire contents of [supabase/migrations/0001_phase1_shipments_and_config.sql](supabase/migrations/0001_phase1_shipments_and_config.sql).
3. Run it. It is idempotent-friendly for a fresh project but will error on tables that already exist, so only run it against an empty database.

### 3. Get the API credentials

In **Project Settings > API**, copy:

- **Project URL** -> `NEXT_PUBLIC_SUPABASE_URL`
- **Project API keys > `anon` `public`** -> `NEXT_PUBLIC_SUPABASE_ANON_KEY`

Both are safe to expose to the browser. The app never uses the `service_role` key.

### 4. Configure Auth

In **Authentication > Providers**, keep **Email** enabled. The app signs in with email + password (`signInWithPassword`) and has **no self-serve signup UI** - accounts are provisioned manually (next section).

For local development you can turn off "Confirm email" under **Authentication > Sign In / Providers > Email** so test accounts work immediately.

## First user

There is no signup page. A user needs two things: an entry in Supabase Auth **and** a matching row in `public.profiles` that assigns a role. `profiles` has no client-side write policy, so roles can only be set from the dashboard or SQL.

### Create the auth user

**Authentication > Users > Add user > Create new user**. Enter an email and password, and tick "Auto Confirm User".

### Assign a role

Run this in the SQL Editor, substituting the email you just used:

```sql
insert into public.profiles (id, role)
select id, 'admin'
from auth.users
where email = 'you@example.com';
```

Roles (see [docs/implementation-roadmap.md](docs/implementation-roadmap.md) -> Phase 2):

| Role | Access |
| --- | --- |
| `admin` | Full access, including delete, restore, permanent purge, and `/settings` |
| `user` | Create and edit entries and bills day to day; no delete, no settings |
| `other` | Read-only |

You now sign in at [http://localhost:3000/login](http://localhost:3000/login).

## Environment variables

Create `.env.local` in the project root:

```
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon public key>
```

- Both values are public (safe client-side) and come from **Project Settings > API**.
- `.env*` files are gitignored. Never commit real values.
- No other environment variables are required. Earlier phases used a `DELETE_PIN`; it was removed entirely in Phase 2 when real auth landed.

## Deployment (Vercel)

1. Push the repo to GitHub/GitLab/Bitbucket.
2. In Vercel, **Add New > Project** and import the repo. Vercel auto-detects Next.js - no build settings to change (`npm run build`, output handled by the Next.js adapter).
3. Under **Settings > Environment Variables**, add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` for the Production (and Preview, if you use it) environments. Use the same Supabase project or a separate one per environment.
4. Deploy. Every push to the default branch ships a production deployment; every other branch/PR gets a preview URL.
5. In Supabase **Authentication > URL Configuration**, add the Vercel domain(s) to the allowed redirect/site URLs.

The Node version Vercel uses is set under **Settings > General > Node.js Version** - keep it at 20.x or later.

## Commands

| Command | Description |
| --- | --- |
| `npm run dev` | Start the dev server at [http://localhost:3000](http://localhost:3000) |
| `npm run build` | Production build (also runs type checking) |
| `npm start` | Serve the production build (run `npm run build` first) |
| `npm test` | Run the full test suite once (Vitest) |
| `npm run lint` | Run ESLint |

## Project layout

```
src/
  app/               App Router routes
    (shell)/         Authenticated app (dashboard, entries, documents, generate-bill, trash, settings)
    login/           Public login page
  components/        UI components, grouped by domain
  lib/               Business logic, Supabase query modules, formatters, constants
  proxy.ts           Session refresh + auth redirects (Next.js 16 proxy, formerly middleware.ts)
supabase/
  migrations/        Single master migration file (pre-production convention)
docs/                Business spec, implementation roadmap, design docs
```

## Further reading

- [CLAUDE.md](CLAUDE.md) - project conventions and coding rules
- [docs/manifest-ledger-spec.md](docs/manifest-ledger-spec.md) - business logic spec, including every POC bug being fixed
- [docs/implementation-roadmap.md](docs/implementation-roadmap.md) - phased build history
