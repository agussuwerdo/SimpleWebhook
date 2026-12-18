# SimpleWebhook

A private webhook inspector. Sign in with Google, create your own webhook URLs, and watch requests arrive live. Everything is stored in Neon Postgres and stays until you clear it.

**Stack:** Next.js (pages router) · Tailwind · Neon Postgres · [Better Auth](https://better-auth.com) (Google sign-in; the same engine Neon Auth is built on) · `pg`

## Features
- Google login; each user only sees their own webhooks and requests
- Multiple named webhooks per user (up to 20), each with a unique unguessable URL: `/api/hook/<slug>`
- Editable webhook URL: pick any free name (3–64 characters of a-z, 0-9, `-`, `_`) in the webhook's settings; availability is checked as you type
- Accepts every HTTP method, extra paths and query strings
- Live request list (updates every 2s, paused when the tab is hidden), filter, pretty JSON / form body, headers, query, raw view, copy as cURL
- Persistent: keeps the newest 500 requests per webhook until you delete them (single request or "Clear all")
- Configurable response (status, content type, body) per webhook

## Setup
1. **Neon:** create a project at [neon.tech](https://neon.tech) and copy the connection string.
2. **Google OAuth:** in Google Cloud Console create an OAuth client (Web). Add the redirect URI `<your-site>/api/auth/callback/google` (and `http://localhost:3000/api/auth/callback/google` for local dev).
3. Copy `.env.example` to `.env.local` and fill it in (`BETTER_AUTH_URL` must be the public URL of your site).
4. Create the tables (idempotent; also runs automatically on `npm run build`):
   ```bash
   npm install
   npm run db:migrate
   npm run dev
   ```

On Vercel, set the same environment variables (`DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`); the build applies the schema. The old Redis variables are no longer used.

## Try it
```bash
curl -X POST 'https://your-site/api/hook/<slug>/any/path?x=1' -H 'Content-Type: application/json' -d '{"hello":"world"}'
```

## Preview deployments (GitHub Action)
`.github/workflows/preview.yml` creates a schema-only Neon branch per pull request, deploys a Vercel preview that uses it, comments the URL on the PR, and deletes the branch when the PR closes.

- Repository **secrets**: `NEON_API_KEY`, `VERCEL_TOKEN`
- Repository **variables**: `NEON_PROJECT_ID`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` (optional: `NEON_PARENT_BRANCH`)
- In Vercel, set the Ignored Build Step to `[ "$VERCEL_GIT_COMMIT_REF" != "master" ]` so only the Action deploys previews (production still deploys from `master`).
- Set `BETTER_AUTH_URL` for the **Production** scope only; previews infer their URL.
- **Stable URL per PR:** every push is also aliased to `<PREVIEW_ALIAS_PREFIX>-pr-<n>.vercel.app` (default prefix `simple-webhook`), and the PR comment lists both that and the push's own address. The alias is removed when the PR closes.
- **Google login on previews:** Google can't be updated by a workflow, so previews sign in through production using Better Auth's OAuth proxy. Register only the production redirect URI, and set `OAUTH_PROXY_PRODUCTION_URL` (e.g. `https://webhook.werdev.my.id`) and a shared random `OAUTH_PROXY_SECRET` in both the Production and Preview scopes on Vercel. This only works once production runs a version that includes the plugin.
