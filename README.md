# PlacementIQ

PlacementIQ is a student-first placement-readiness platform. This pnpm
monorepo has independently runnable frontend and backend services.

## Repository structure

```text
Browser
  │ Neon Auth session
  ▼
apps/web  · Next.js UI and authentication · http://localhost:3000
  │ private server-to-server request
  ▼
apps/api  · Fastify business API and logs · http://127.0.0.1:4000
  │ Drizzle ORM
  ▼
Neon PostgreSQL
```

The web service owns pages, authentication cookies, and route protection. The
API owns business rules, validation, SQL, migrations, and structured logs. The
browser never receives the database URL or internal API key.

## Prerequisites

- Node.js 20 or newer
- pnpm 10
- A Neon Postgres project with Neon Auth enabled

## Local setup

1. Copy both `apps/api/.env.example` and `apps/web/.env.example` to matching
   `.env.local` files.
2. Put `DATABASE_URL` and `DATABASE_MIGRATION_URL` only in the API environment.
3. Configure the Neon Auth endpoint and cookie secret in the web environment.
4. Generate an independent `INTERNAL_API_KEY` of at least 32 characters and
   use the same value in both environment files.
5. Install dependencies and apply migrations:

```bash
pnpm install
pnpm db:migrate
pnpm db:migrate
```

For compatibility with the original local environment, the API temporarily
loads `apps/web/.env.local` and falls back to its cookie secret if an explicit
internal key is missing. New setups should use separate environment files.

## Run frontend and backend separately

```powershell
# Terminal 1 — backend with independent request/error logs
cd C:\Users\sjshe\Placement
pnpm dev:api
```

```powershell
# Terminal 2 — frontend
cd C:\Users\sjshe\Placement
pnpm dev:web
```

Run both in one terminal with `pnpm dev`. Open `http://localhost:3000`; the API
health endpoint is `http://127.0.0.1:4000/health`.

## Useful commands

```bash
pnpm dev:api      # Start only the Fastify backend
pnpm dev:web      # Start only the Next.js frontend
pnpm dev          # Start both services
pnpm build        # Build every service
pnpm lint         # Lint every service
pnpm test         # Test every service
pnpm db:verify    # Verify the live Neon schema
pnpm db:generate  # Generate a backend migration
pnpm db:migrate   # Apply backend migrations
```

## Security notes

- Never commit `.env.local` or a Neon connection string.
- Use a non-production Neon branch for local development.
- Keep database URLs only in `apps/api/.env.local` and never use a
  `NEXT_PUBLIC_` prefix.
- API URLs are observable; authentication, authorization, validation, rate
  limiting, private credentials, and network restrictions provide security.
- Keep the API on `127.0.0.1` locally and a private network in production.
- Keep the cookie secret stable across deployments and rotate it deliberately.
- Database migrations are reviewed SQL files under `apps/api/drizzle/`.

## Current milestone

- [x] Separate Next.js frontend and Fastify backend
- [x] Neon Postgres and backend-owned Drizzle configuration
- [x] Versioned initial migration and SDE seed data
- [x] Neon Auth proxy, auth pages, and protected routes
- [x] Validated learner onboarding through the API
- [x] Authenticated dashboard data through the API
- [x] Structured API logs, security headers, rate limiting, and tests
- [ ] Diagnostic assessment engine (next milestone)
