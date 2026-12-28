# Huddle

[![CI](https://github.com/Ashiii27/huddle/actions/workflows/ci.yml/badge.svg)](https://github.com/Ashiii27/huddle/actions/workflows/ci.yml)
[![Deploy web demo](https://github.com/Ashiii27/huddle/actions/workflows/deploy-web.yml/badge.svg)](https://github.com/Ashiii27/huddle/actions/workflows/deploy-web.yml)

Huddle is a private, invite-only home base for a close friend group: plan hangouts, split
money and settle up over UPI, share moods, see what friends are listening to, and remember the
good times. It lives beside the group chat, not instead of it. It is built privacy-first:
every row belongs to a group and Postgres Row Level Security enforces membership on every
request, with cross-group tests in CI to prove it.

**Try it with a made-up group, no account needed:** https://ashiii27.github.io/huddle/sign-in?demo=1

**The real thing:** https://ashiii27.github.io/huddle/ (deployed from `main`)

## Status

Phase 1a (setup) is done. Today you can:

- sign in with an **email link** or **Continue with Google** (no passwords),
- pick a name, then **start a group** (name, emoji, colour) or **join one** from an invite link,
- as the owner, **create, share and revoke invite links** (7 days, up to 10 people each),
- **add shared expenses** with equal or custom splits and see who owes what,
- **plan a hangout**: offer times and places, let everyone tick what works, then confirm one,
- **settle up** over UPI or in cash with the fewest payments, and undo a payment that never arrived,
- **comment** on plans and expenses, **nudge** people to answer or pay, and **share a plan to WhatsApp**,
- see **who's around**, share a mood, and run **quick polls**,
- give each other **nicknames and titles**, under a group banner,
- share **photos that disappear** after 24 hours, or keep them on the **Memory Wall**,
- **react** to anything,
- keep things worth finding again in **spaces**, topic boards with posts and comments,
- see the member list, leave a group, and sign out.

Group isolation and the invite rules are enforced by Postgres RLS and database functions, with
370 pgTAP checks in CI. What's next is in
[docs/ROADMAP.md](docs/ROADMAP.md), and details are in
[docs/STATUS.md](docs/STATUS.md).

## Documentation

| Doc | What's in it |
| --- | --- |
| [docs/STATUS.md](docs/STATUS.md) | What works, open items, next steps |
| [docs/guide/](docs/guide/README.md) | A course: how Huddle was planned and built from scratch, every file explained |
| [docs/ROADMAP.md](docs/ROADMAP.md) | What gets built next, in what order, and what's left out |
| [docs/SETUP.md](docs/SETUP.md) | Full setup from scratch: local app, Supabase, GitHub Pages, Google sign-in, SMTP, troubleshooting |
| [docs/CONFIGURATION.md](docs/CONFIGURATION.md) | What each live dashboard is set to (no secrets) |
| [docs/BUILD_LOG.md](docs/BUILD_LOG.md) | How it was built: stages, decisions and why, issues and fixes |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Diagram, sign-in flows, onboarding, data model, layout |
| [docs/SECURITY.md](docs/SECURITY.md) | Threat model, RLS, invites, auth, secrets, tests |
| [docs/adr/](docs/adr/) | Decision records |

## Stack

- **App:** React Native + Expo (TypeScript, Expo Router), one codebase for Android and web
- **Backend:** Supabase free tier (Mumbai): Auth (email + Google), Postgres with RLS; Realtime,
  Storage and Edge Functions as features need them
- **Auth:** passwordless email magic link and Google OAuth through Supabase
- **Android:** APK from EAS Build, sideloaded; native widgets in Kotlin (Jetpack Glance)
- **Web:** static Expo web export on GitHub Pages
- **Cost:** zero, free tiers only

## Roadmap

| Stage | Scope |
| --- | --- |
| Foundation | ✅ Auth, groups, invites, Hangout Planner, Shared Money |
| 1. Lighter and quicker | ✅ Tidier Home, quick answers, WhatsApp sharing, comments, nudges |
| 2. The group's own place | ⏳ Who's around, spaces, polls, moods, disappearing photos, reactions |
| 3. Beyond the app | Notifications, photo widget, music sharing and widget (needs a new APK) |
| 4. Memories | Memory Wall, photos on past hangouts |
| 5. Demo mode | "Try demo" without an account |

The full plan, including what's left to WhatsApp on purpose, is in [docs/ROADMAP.md](docs/ROADMAP.md).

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

## Deploying and backend setup

Every push to `main` deploys the web demo to GitHub Pages through
`.github/workflows/deploy-web.yml`. The one-time setup (Pages source, the two public
`EXPO_PUBLIC_*` repo variables, Supabase migrations, Auth redirect URLs, Google sign-in and
optional SMTP) is written out step by step in [docs/SETUP.md](docs/SETUP.md), and the values the
live project uses are in [docs/CONFIGURATION.md](docs/CONFIGURATION.md).

## Project layout

```
src/app/              screens (Expo Router): sign-in, setup, welcome, join, privacy, (tabs)/
src/components/       shared UI
src/lib/              Supabase client, session, auth and invite links, money helpers
supabase/migrations/  schema, RLS policies, invite functions
supabase/tests/       pgTAP tests (cross-group RLS, invites)
docs/                 status, setup, configuration, build log, architecture, security, ADRs
.github/workflows/    CI, web deploy, Supabase keep-alive
```
