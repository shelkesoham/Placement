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
  │ coding jobs
  ▼
Judge0 · isolated code execution
```

The web service owns pages, authentication cookies, and route protection. The
API owns business rules, validation, SQL, migrations, and structured logs. The
browser never receives the database URL or internal API key.

## Prerequisites

- Node.js 20 or newer
- pnpm 10
- A Neon Postgres project with Neon Auth enabled
- A modern browser with microphone permission for live voice transcription

## Local setup

1. Copy both `apps/api/.env.example` and `apps/web/.env.example` to matching
   `.env.local` files.
2. Put `DATABASE_URL` and `DATABASE_MIGRATION_URL` only in the API environment.
3. Configure the Neon Auth endpoint and cookie secret in the web environment.
4. Generate an independent `INTERNAL_API_KEY` of at least 32 characters and
   use the same value in both environment files.
5. `JUDGE0_API_URL` defaults to the official public Judge0 instance. For a
   hosted provider, configure its key and host only in `apps/api/.env.local`.
6. Configure `AI_EVALUATION_BASE_URL`, `AI_EVALUATION_API_KEY`, and
   `AI_EVALUATION_MODEL` in the API environment for written-answer grading.
   Eligible Neon AI Gateway projects may use the `NEON_AI_GATEWAY_*` variables
   instead; verify current gateway availability for the Neon project's region
   and plan before relying on it.
7. Install dependencies and apply migrations:

```bash
pnpm install
pnpm db:migrate
```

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
pnpm db:verify-assessment # Verify and clean up a live assessment flow
pnpm db:generate  # Generate a backend migration
pnpm db:migrate   # Apply backend migrations
```

Production deployment instructions and the release checklist are in
[`DEPLOYMENT.md`](./DEPLOYMENT.md). The included GitHub Actions workflow runs
linting, all tests, and production builds for every pull request.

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
- Proctoring requires explicit learner consent. Camera preview remains local;
  only consent and integrity event metadata are persisted.
- Proctoring events are review signals, not proof of misconduct.

## Current milestone

- [x] Separate Next.js frontend and Fastify backend
- [x] Neon Postgres and backend-owned Drizzle configuration
- [x] Versioned initial migration and SDE seed data
- [x] Neon Auth proxy, auth pages, and protected routes
- [x] Validated learner onboarding through the API
- [x] Authenticated dashboard data through the API
- [x] Structured API logs, security headers, rate limiting, and tests
- [x] Curated question bank with difficulty and skill metadata
- [x] Weighted, resumable diagnostic assessment sessions
- [x] Answer autosave, navigation, expiry, and protected submission
- [x] Live Neon assessment-flow verification
- [x] Persisted overall and per-skill assessment scoring
- [x] Gap analysis with prioritized practice recommendations
- [x] Authenticated assessment results page
- [x] Dashboard and progress history
- [x] Monaco coding editor with Python, JavaScript, Java, and C++
- [x] Secure Judge0 batch execution with sample and hidden test cases
- [x] Per-user verdict, runtime, memory, and submission history
- [x] Curated written interview question bank
- [x] AI evaluation for accuracy, completeness, and clarity
- [x] Persisted feedback, improved answers, retry flow, and written progress
- [x] Personalized AI generation for multiple-choice and written questions
- [x] Generated-question validation, duplicate prevention, private drafts, and history
- [x] Immediate MCQ scoring and Week 9 evaluation for generated written answers
- [x] Unified, role-weighted Skill Profile across assessment, coding, and written evidence
- [x] Eight career tracks with role-weighted skills and assessment-ready question coverage
- [x] Role-scoped banks with 50 MCQs, 50 coding problems, and 30 theory questions per track
- [x] Randomized role-aware fetching and safe invalidation of old in-progress assessments after role changes
- [x] Sequential voice-agent interviews with Beginner, Intermediate, and Advanced role-scoped questions, browser speech recognition, editable fallback, AI scoring, and delivery metrics
- [x] Consent-based assessment and voice proctoring for camera, fullscreen, tab, focus, copy, and paste events
- [x] Automated CI for linting, tests, and production builds
- [x] Separate Render API and Vercel web deployment configuration
