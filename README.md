# Manifest Ledger

A real, hosted re-implementation of the Manifest Ledger POC: a trucking/tanker transport business's ledger covering daily loading entries, statement of bills, bill generation, document expiry tracking, and trash.

See [CLAUDE.md](CLAUDE.md) for project conventions and [docs/](docs/) for the business logic spec and implementation roadmap.

## Prerequisites

- Node.js 20.9 or later (the minimum required by Next.js 16)
- A [Supabase](https://supabase.com) project

## Setup

Install dependencies:

```bash
npm install
```

Apply the database schema to your Supabase project using the migration in `supabase/migrations/`, either via the Supabase CLI or by running its SQL in the Supabase dashboard's SQL editor.

Create a `.env.local` file in the project root with:

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

Both values are public (safe to expose client-side) and come from your Supabase project's API settings. `.env*` files are gitignored — never commit real values.

## Commands

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server at [http://localhost:3000](http://localhost:3000) |
| `npm test` | Run the test suite (Vitest) |
| `npm run lint` | Run ESLint |
| `npm run build` | Build for production |
| `npm start` | Serve the production build |

## Auth

The app is gated behind Supabase Auth with role-based access (Admin and non-Admin roles). Destructive actions (delete, restore, purge) are Admin-only. See the roadmap's [Phase 2](docs/implementation-roadmap.md) and [Phase 6](docs/implementation-roadmap.md) sections for the full role model.

## Deployment

Deployed on Vercel.

## Further reading

- [CLAUDE.md](CLAUDE.md) — project conventions and coding rules
- [docs/manifest-ledger-spec.md](docs/manifest-ledger-spec.md) — business logic spec
- [docs/implementation-roadmap.md](docs/implementation-roadmap.md) — phased build history
