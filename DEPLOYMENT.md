# PlacementIQ deployment

The production layout keeps the two services separate:

- `apps/web`: Next.js on Vercel
- `apps/api`: Fastify on Render
- data and authentication: Neon
- code execution: Judge0
- AI evaluation and generation: an OpenAI-compatible provider configured only on the API

## 1. Prepare Neon

1. Rotate any database password that has ever been pasted into chat, source code, or terminal history.
2. Use the pooled Neon URL (hostname contains `-pooler`) as the API's `DATABASE_URL`.
3. Use the direct Neon URL as `DATABASE_MIGRATION_URL` locally, then run `pnpm db:migrate` once before deploying the matching release.
4. Keep production and development on separate Neon branches.

## 2. Deploy the API to Render

Create a Blueprint from the repository's `render.yaml`. Set these secrets in Render:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Pooled production Neon connection string |
| `INTERNAL_API_KEY` | Random secret of at least 32 characters; use the same value in Vercel |
| `AI_EVALUATION_BASE_URL` | OpenAI-compatible `/v1` base URL |
| `AI_EVALUATION_API_KEY` | Backend-only AI provider credential |

If Judge0 uses a hosted account, also set `JUDGE0_API_KEY` and `JUDGE0_API_HOST`. The API listens on Render's injected `PORT`, writes structured logs to stdout, and exposes `/health`, which verifies database connectivity.

After deployment, verify:

```powershell
Invoke-RestMethod https://YOUR-API.onrender.com/health
```

## 3. Deploy the web app to Vercel

Import the same Git repository and set the Vercel project's Root Directory to `apps/web`. Add:

| Variable | Purpose |
| --- | --- |
| `NEON_AUTH_BASE_URL` | Production branch's Neon Auth endpoint |
| `NEON_AUTH_COOKIE_SECRET` | Stable random secret of at least 32 characters |
| `API_INTERNAL_URL` | Public HTTPS URL of the Render API |
| `INTERNAL_API_KEY` | Exact same secret used by the API |
| `NEXT_PUBLIC_APP_URL` | Final Vercel or custom-domain URL |

`DATABASE_URL`, AI keys, and Judge0 keys must never be added to the web project.

## 4. Allow the production domain in Neon Auth

Add the final web URL to the Neon Auth trusted-domain list before testing sign-in. Also keep the appropriate callback paths allowed for the production hostname.

## 5. Release checklist

1. `pnpm lint`
2. `pnpm test`
3. `pnpm build`
4. Apply migrations with the direct database URL.
5. Deploy the API and verify `/health`.
6. Deploy the web app and test sign-up, onboarding, assessment, coding, written evaluation, AI generation, and `/skills` with a non-admin test user.
7. Confirm browser source and network responses contain no database or provider secrets.
8. Confirm API failures appear in Render logs with a request ID while users receive a safe error message.
