# Huddle

[![CI](https://github.com/Ashiii27/huddle/actions/workflows/ci.yml/badge.svg)](https://github.com/Ashiii27/huddle/actions/workflows/ci.yml)
[![Deploy web demo](https://github.com/Ashiii27/huddle/actions/workflows/deploy-web.yml/badge.svg)](https://github.com/Ashiii27/huddle/actions/workflows/deploy-web.yml)

Huddle is a private, invite-only home base for a close friend group: plan hangouts, split
money and settle up over UPI, share moods, see what friends are listening to, and remember the
good times. It lives beside the group chat, not instead of it. It is built privacy-first:
every row belongs to a group and Postgres Row Level Security enforces membership on every
request, with cross-group tests in CI to prove it.

**Live web demo:** https://ashiii27.github.io/huddle/ (deployed from `main`)

## Stack

- **App:** React Native + Expo (TypeScript, Expo Router), one codebase for Android and web
- **Backend:** Supabase free tier: Auth, Postgres with RLS, Realtime, Storage, Edge Functions
- **Android:** APK from EAS Build, sideloaded; native widgets in Kotlin (Jetpack Glance)
- **Web:** static Expo web export on GitHub Pages
- **Cost:** zero, free tiers only

More in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/SECURITY.md](docs/SECURITY.md)
and the [decision records](docs/adr/).

## Roadmap

| Phase | Scope |
| --- | --- |
| 1. MVP | Auth, groups, invites, Hangout Planner, Shared Money, notifications, demo mode |
| 2. Social | Decide-For-Us lists, presence, mood status, first widgets, native extras |
| 3. Memories | Memory Wall, Music tab (now playing + "Listen too" in YT Music), more widgets |
| 4. Optional | Multiple groups, export, offline, iOS |

## Getting started

Requirements: Node 22, npm, and (for the database) the [Supabase CLI](https://supabase.com/docs/guides/local-development) with Docker.

```bash
npm install
cp .env.example .env        # add your Supabase URL and anon key
npm run web                 # web in the browser
npm run android             # Android emulator or device (Expo Go / dev build)
```

Checks (the same ones CI runs):

```bash
npm run lint
npm run typecheck
npm test
supabase db start && supabase test db   # RLS tests, needs Docker
```

## Deploying the web demo

`.github/workflows/deploy-web.yml` exports the web build and publishes it to GitHub Pages on
every push to `main`. One-time setup: in the repo's **Settings → Pages**, set **Source** to
**GitHub Actions**. To point the demo at a real backend, add `EXPO_PUBLIC_SUPABASE_URL` and
`EXPO_PUBLIC_SUPABASE_ANON_KEY` under **Settings → Secrets and variables → Actions → Variables**.

## Supabase setup

1. Apply the migrations in `supabase/migrations/` in order (Supabase dashboard → SQL Editor, or
   `supabase link` then `supabase db push`).
2. Authentication → URL Configuration: set the Site URL to the web app
   (`https://ashiii27.github.io/huddle/`), and add it and `huddle://**` to the redirect URLs.
   The second one lets the sign-in link in the email open the Android app.
3. Optional, recommended: Authentication → Emails → SMTP Settings, plug in a free SMTP provider.
   The built-in sender allows only a few emails an hour and its templates can't be edited. With
   your own SMTP, add `{{ .Token }}` to the **Magic link or OTP** template so the email also
   carries a code people can type in.
4. Google sign-in (optional, free): in Google Cloud Console create an OAuth client of type
   **Web application** with the authorized redirect URI
   `https://<project-ref>.supabase.co/auth/v1/callback`, then paste its client ID and secret
   into Authentication → Sign In / Providers → Google.

## Project layout

```
src/app/              screens (Expo Router)
src/components/       shared UI
src/lib/              Supabase client, money helpers
supabase/migrations/  schema + RLS policies
supabase/tests/       pgTAP tests (cross-group RLS)
docs/                 architecture, security, ADRs
.github/workflows/    CI, web deploy, Supabase keep-alive
```
