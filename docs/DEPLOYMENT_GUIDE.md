# Deployment Guide

How AI Planner is deployed and configured for production.

**Production URL:** https://ai-planner-taupe.vercel.app

---

## Overview

| Service | Role |
|---------|------|
| **Vercel** | Hosts the Next.js app, builds on push |
| **Supabase** | Auth (magic link, future Google OAuth) + Postgres (tasks, preferences) |
| **GitHub** | Source repository connected to Vercel |

---

## Prerequisites

- Node.js 20+ (local development)
- GitHub repository with the project
- Supabase project (free tier sufficient for current scale)
- Vercel account linked to GitHub

---

## Local Development

```bash
npm ci        # or npm install; recreates node_modules from package-lock.json
npm run dev
```

Open http://localhost:3000.

All environment keys are listed with placeholders in [`.env.example`](../.env.example); copy it to `.env.local` and fill in only what you need.

Generated folders are never committed (see `.gitignore`): `node_modules/` (dependencies — rebuild with `npm ci`), `.next/` (build and dev output — rebuild with `npm run build` or `npm run dev`; safe to delete). `.git/` is Git's own database; never edit it by hand.

### Optional: local cloud sync

Create `.env.local` in the project root (never commit this file):

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

Restart the dev server after changing env vars.

Without these variables, the app works in **local-only mode** (localStorage only).

---

## Supabase Setup

### 1. Create a project

1. Go to [supabase.com](https://supabase.com) and create a project
2. Note the **Project URL** and **anon public** key (Settings → API)

### 2. Run the database migration

In Supabase Dashboard → **SQL Editor**, run the contents of:

```
supabase/migrations/001_cloud_sync.sql
```

This creates:
- `public.tasks` with RLS policies
- `public.user_preferences` with RLS policies

For Google Calendar (Mission 11), also run:

```
supabase/migrations/002_google_calendar_connections.sql
```

This creates `public.google_calendar_connections` (RLS on, no policies, browser roles revoked).

For the poker module (Mission 13), run in order:

```
supabase/migrations/003_poker_analyzer.sql
supabase/migrations/004_poker_profiles_advice.sql
```

003 creates `poker_players`, `poker_sessions`, `poker_session_seats` and `poker_hand_observations`; 004 adds profile/stats columns, table-context columns and the `poker_exploit_advice` history table, all with owner-only RLS. Both are idempotent — re-running is safe, and 004 works whether or not 003 was already applied.

### 3. Configure Auth

**Email magic link (working today):**

1. Authentication → Providers → Email — ensure enabled
2. Authentication → URL Configuration:
   - **Site URL:** `https://ai-planner-taupe.vercel.app` (or your Vercel URL)
   - **Redirect URLs:** add `https://ai-planner-taupe.vercel.app/auth/callback` and `http://localhost:3000/auth/callback`

   The app requests exactly `<origin>/auth/callback` (no query string), so these exact entries match. If a redirect URL doesn't match, Supabase silently sends the link to the **Site URL** instead — for local testing that means production, and sign-in fails with "PKCE code verifier not found". A wildcard such as `http://localhost:3000/**` also works.

**Google OAuth (not fully enabled):**

1. Authentication → Providers → Google — configure Client ID and Secret from Google Cloud Console
2. Add authorized redirect URI in Google Console matching Supabase callback URL
3. Enable the provider in Supabase

Until Google is configured, use email magic link.

---

## Google Calendar Setup (Mission 11)

Separate from Supabase sign-in. Skip this section to run without Calendar — the card will say "not configured".

### Google Cloud Console

1. Create/select a project → **APIs & Services → Library** → enable **Google Calendar API**
2. **OAuth consent screen** → External (or Internal for Workspace) → add scope `https://www.googleapis.com/auth/calendar.freebusy` → add test users while in Testing mode
3. **Credentials → Create credentials → OAuth client ID → Web application**
4. **Authorized redirect URIs:**
   - `https://ai-planner-taupe.vercel.app/api/google-calendar/callback`
   - `http://localhost:3000/api/google-calendar/callback`
5. Copy the client id and secret

Preview deployments use different hostnames; either add each preview URL or test Calendar on production/localhost only.

### Environment variables (server-only — never prefix with `NEXT_PUBLIC_`)

```env
GOOGLE_CALENDAR_CLIENT_ID=...apps.googleusercontent.com
GOOGLE_CALENDAR_CLIENT_SECRET=...
GOOGLE_TOKEN_ENCRYPTION_KEY=   # openssl rand -base64 32
SUPABASE_SECRET_KEY=           # Supabase → Project Settings → API Keys → Secret keys (sb_secret_...)
# GOOGLE_CALENDAR_REDIRECT_URI=https://ai-planner-taupe.vercel.app/api/google-calendar/callback  (optional)
```

Add them to `.env.local` locally and to Vercel (Production; Preview if used). Keep real values in the team password manager (Bitwarden) — never in the repo, docs, PRs or chat. Changing `GOOGLE_TOKEN_ENCRYPTION_KEY` invalidates stored connections — users simply reconnect.

`SUPABASE_SECRET_KEY` must be a Supabase **Secret API key** (`sb_secret_...`). The legacy `SUPABASE_SERVICE_ROLE_KEY` (JWT) is no longer read — if it is still set in Vercel or `.env.local`, add `SUPABASE_SECRET_KEY` and remove the old variable. A publishable key or legacy JWT in `SUPABASE_SECRET_KEY` is rejected as "not configured". Supabase also refuses secret keys sent from a browser, so the key only works server-side.

If the card says "not configured", the server log line `[google-calendar/status] Not configured:` lists which variables are missing or malformed (names only).

After setup, run the real-credential acceptance checklist in [MISSION_11.md](../MISSION_11.md#manual-acceptance-tests-sam-real-credentials), preferably on localhost first.

---

## Poker Module Setup (Mission 13)

Optional. Without it the Poker tab still works with rule-based advice once migrations 003 and 004 are applied.

### Environment variables (server-only — never prefix with `NEXT_PUBLIC_`)

```env
GEMINI_API_KEY=                 # Google AI Studio API key
GEMINI_MODEL=gemini-2.5-flash   # optional
GEMINI_TIMEOUT_MS=8000          # optional, 2000–20000
```

Add them to `.env.local` locally and to Vercel (Production; Preview if used), then redeploy. Keep the real key in the team password manager — never in the repo, docs, PRs or chat. The key is read only by `lib/poker/gemini/config.ts` and sent to Google in a request header.

To check: record a hand in the Poker tab. The profile card shows "AI · Gemini" when the call succeeded, or "规则兜底" with the reason.

---

## Vercel Deployment

### Initial setup (Mission 06)

1. Push repository to GitHub
2. Import project in Vercel dashboard
3. Framework preset: **Next.js**
4. Add environment variables (Production + Preview recommended):

| Name | Value |
|------|-------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key |

5. Deploy

### Subsequent deploys

Push to the connected branch — Vercel rebuilds automatically.

### Verify deployment

```bash
npm run lint
npm run typecheck
npm run build
```

GitHub Actions (`.github/workflows/ci.yml`) runs the same three checks on every pull request update. It needs no secrets.

Then on the live URL:

- [ ] App loads on desktop and mobile
- [ ] Add / complete / restore tasks work
- [ ] Sign in with email magic link
- [ ] Tasks sync after refresh on a second device/browser
- [ ] (If configured) Connect Google Calendar → busy periods load for Today / Tomorrow / Next 7 days → Disconnect

---

## Environment Variable Checklist

| Check | Action |
|-------|--------|
| URL matches Supabase project | Copy from Settings → API, not a stale/old project |
| Anon key matches same project | Pair URL and key from the same Supabase project |
| Vercel env vars set for Production | Redeploy after changing env vars |
| Redirect URLs include production domain | Supabase Auth → URL Configuration |

Wrong URL or mismatched keys cause **failed fetch / DNS errors** in the browser. See [KNOWN_ISSUES.md](./KNOWN_ISSUES.md).

---

## Diagnostic Script

A Supabase connectivity diagnostic exists for troubleshooting:

```bash
npx tsx scripts/diagnose-supabase.ts
```

Requires env vars to be set locally. Does not modify data.

---

## Rollback

Vercel keeps deployment history. Use the Vercel dashboard to promote a previous deployment if a bad release ships.

Database changes in Supabase are not automatically rolled back — test migrations in a staging project when possible.

---

## Related Docs

- [ARCHITECTURE.md](./ARCHITECTURE.md) — how auth and sync work
- [KNOWN_ISSUES.md](./KNOWN_ISSUES.md) — deployment and auth pitfalls
- [MISSION_06.md](../MISSION_06.md) — original deploy mission spec
- [MISSION_07.md](../MISSION_07.md) — cloud sync mission spec
