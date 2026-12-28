# Architecture

Huddle is one Expo (React Native + TypeScript) codebase that ships as an Android app and as a
static web build, talking directly to a Supabase project. There is no custom backend server:
Postgres Row Level Security decides every read and write, and anything that needs more rights
than the caller runs as a `security definer` database function (today) or an Edge Function
(planned, for things that need a third-party secret).

Pieces marked _planned_ are in the build plan but not built yet. See [STATUS.md](STATUS.md).

## System diagram

```mermaid
flowchart LR
  subgraph Clients
    A[Android app<br/>React Native + Expo]
    W[Web demo<br/>Expo web on GitHub Pages]
    G[Home-screen widgets<br/>Kotlin + Jetpack Glance<br/><i>planned</i>]
  end
  subgraph Supabase["Supabase (free tier, Mumbai)"]
    AUTH[Auth<br/>email magic link / OTP<br/>Google OAuth]
    DB[(Postgres<br/>RLS on every table<br/>invite functions)]
    RT[Realtime <i>planned</i>]
    ST[Storage, private buckets <i>planned</i>]
    FN[Edge Functions <i>planned</i><br/>push, track matching, demo login]
    CRON[pg_cron <i>planned</i><br/>photo expiry, demo reset]
  end
  GOOG[Google OAuth]
  YT[YouTube Data API v3 <i>planned</i>]
  PUSH[Expo push / FCM <i>planned</i>]
  GH[GitHub Actions<br/>CI, Pages deploy, keep-alive]

  A -- anon key + user JWT --> AUTH & DB & RT & ST
  W -- anon key + user JWT --> AUTH & DB
  AUTH <--> GOOG
  A -- writes snapshot --> G
  A & W --> FN
  FN -- service role, server only --> DB
  FN -- API key, server only --> YT
  FN --> PUSH --> A
  CRON --> DB
  GH -- deploys --> W
  GH -- daily ping --> DB
```

## Hosting and environments

| Piece | Where it runs | Notes |
| --- | --- | --- |
| Web demo | GitHub Pages, `https://ashiii27.github.io/huddle/` | Static `expo export`, built with `experiments.baseUrl = "/huddle"` |
| Android app | Sideloaded APK from EAS Build; Expo Go for development | URL scheme `huddle://`, package `app.huddle.android` |
| Backend | Supabase project `jjvlckpylymleqbdfuvq`, Free plan, Mumbai | One environment (production). A staging project is optional later. |
| CI/CD | GitHub Actions | `ci.yml`, `deploy-web.yml`, `supabase-keepalive.yml` |

Configuration values for each are in [CONFIGURATION.md](CONFIGURATION.md).

## Sign-in flows

All methods are passwordless and end in the same Supabase session. The web build keeps the
session in `localStorage`; Android keeps it in the Keystore via `expo-secure-store`. Why it's
built this way: [ADR 0003](adr/0003-sign-in-methods.md).

### Email (magic link)

```mermaid
sequenceDiagram
  participant U as User
  participant App
  participant SB as Supabase Auth
  participant M as Inbox
  U->>App: enters email
  App->>SB: signInWithOtp(email, emailRedirectTo)
  Note right of App: web: origin + /huddle/<br/>Android: huddle://
  SB->>M: email with link (and code, once custom SMTP is on)
  U->>M: taps link
  M->>SB: /auth/v1/verify
  SB-->>App: redirect to emailRedirectTo #access_token=...&refresh_token=...
  Note over App: web: supabase-js reads the URL (detectSessionInUrl)<br/>Android: useSignInLink → tokensFromUrl → setSession
```

If the email has a code, the user can type it instead; the app calls `verifyOtp`.

### Google

```mermaid
sequenceDiagram
  participant U as User
  participant App
  participant SB as Supabase Auth
  participant G as Google
  U->>App: Continue with Google
  App->>SB: signInWithOAuth(google, redirectTo)
  Note right of App: web: full-page redirect<br/>Android: openAuthSessionAsync (in-app browser)
  SB->>G: OAuth consent (openid, email, profile)
  G-->>SB: /auth/v1/callback
  SB-->>App: redirect to redirectTo #access_token=...
  Note over App: web: supabase-js picks up the session<br/>Android: tokensFromUrl → setSession
```

The Google client secret lives only in Supabase. Google sees one Web OAuth client whose
redirect URI is Supabase's callback.

## Onboarding and navigation

`src/app/_layout.tsx` wraps the app in a `SessionProvider` (`src/lib/session.tsx`) that loads
the session, the profile and the most recently joined group. Each onboarding step is an Expo
Router `Stack.Protected` group that only exists while its guard holds:

```mermaid
flowchart LR
  S[sign-in] -->|session| P[setup<br/>pick a name]
  P -->|profile| W[welcome<br/>start or join a group]
  W -->|group| T["(tabs)<br/>Home, Plans, Money, Hangout"]
  J[join?code=...] -->|redeem| T
  PR[privacy<br/>public]
```

- A blocked route redirects to the current step (`redirectTo={home}`), so nobody can deep-link
  past a step and the public `/privacy` page never becomes the fallback.
- An invite link opened before sign-in is saved (`src/lib/pending-link.ts`) and reopened
  once the person has a profile.
- A shared plan link opened before sign-in works the same way, and opens the plan once the person is in
  a group. Members of other groups only see that the plan doesn't exist.
- `(tabs)` is the stack's anchor, so a screen opened straight from a link still leads back to Home.
- The database enforces the real rules either way; the guards are UX.

## Data model (built)

Defined in `supabase/migrations/`. Every table has RLS on.

| Table | Key columns | Access rules |
| --- | --- | --- |
| `profiles` | `id` (= auth user), `name`, `avatar_url` (a path in the private `avatars` bucket), `upi_id`, `push_token` | You manage your own; you can read people who share an active group with you |
| `groups` | `id`, `name`, `emoji`, `color`, `created_by` | Members read; anyone signed in can create (and becomes owner via trigger); owners update |
| `memberships` | `group_id`, `user_id`, `role` (owner/member), `joined_at`, `left_at` | Members read the roster; only `left_at` is writable (owners remove, members leave); inserts only via `redeem_invite` or the owner trigger |
| `invites` | `group_id`, `code_hash`, `expires_at`, `max_uses`, `uses`, `revoked_at` | Owners read and may set `revoked_at` only; created via `create_invite` |
| `invite_attempts` | `user_id`, `attempted_at` | No client access; used for rate limiting |
| `expenses` | `group_id`, `description`, `amount_paise`, `paid_by`, `created_by`, `receipt` (a path in the private `receipts` bucket), `deleted_at` | Members read; written only through `create_expense`, `delete_expense` and `set_receipt` |
| `expense_shares` | `expense_id`, `group_id`, `user_id`, `share_paise` | Members read; written only through `create_expense` |
| `settlements` | `group_id`, `paid_by`, `paid_to`, `amount_paise`, `method`, `deleted_at` | Members read; written only through `create_settlement` and `undo_settlement` |
| `plans` | `group_id`, `title`, `created_by`, `votes_close_at`, `confirmed_time`, `confirmed_place`, `cancelled_at` | Members read; written only through the plan functions |
| `plan_options` | `plan_id`, `group_id`, `starts_at` or `place` | Members read; written only through `create_plan` |
| `plan_answers`, `plan_votes` | Who has answered, and which options they ticked | Members read; written only through `answer_plan` |
| `comments` | `group_id`, `plan_id`, `expense_id`, `post_id` or `photo_id`, `parent_id`, `author`, `body`, `deleted_at` | Members read; written only through `add_comment` and `delete_comment` |
| `nudges` | `group_id`, `plan_id` (null: about money), `from_user`, `to_user` | Members read plan nudges; only the two people read money ones; written only through `nudge_about_plan` and `nudge_to_pay` |
| `statuses` | `group_id`, `user_id` (one each), `emoji`, `words`, `joinable`, `ends_at` | Members read current ones; expired ones are hidden from everyone; written only through `set_status` and `clear_status` |
| `status_joins` | `status_id`, `group_id`, `user_id` | Members read, while the status is current; written only through `join_status` |
| `polls`, `poll_options`, `poll_votes` | The question and `closes_at`; the choices in order; one vote per person | Members read; written only through `create_poll`, `vote_poll` and `delete_poll` |
| `spaces` | `group_id`, `name`, `emoji`, `created_by` | Members read; written only through `create_space` and `delete_space` |
| `posts` | `space_id`, `group_id`, `author`, `body` | Members read; written only through `add_post` and `delete_post` |
| `reactions` | `post_id`, `comment_id`, `status_id` or `photo_id`, `user_id`, `emoji` | Members read, until a status expires; written only through `react` |
| `photos` | `group_id`, `author`, `path` in the private bucket, `expires_at` (`infinity` once kept), `plan_id` | Members read until it expires; written only through `add_photo` and `delete_photo` |
| `group_balances` (view) | `group_id`, `user_id`, `net_paise` | Runs with the caller's RLS (`security_invoker`); positive means owed money |

Database functions: `is_member(gid)`, `is_owner(gid)`, `create_invite(gid, max_uses, valid_days)`,
`preview_invite(code)`, `redeem_invite(code)`,
`create_expense(gid, what, total_paise, payer, shares)`, `delete_expense(eid)`, `set_receipt(eid, file)`,
`create_settlement(gid, payer, payee, total_paise, how)`, `undo_settlement(sid)`,
`create_plan(gid, what, times, places, closes_at)`, `answer_plan(pid, option_ids)`,
`confirm_plan(pid, time_option, place_option)`, `cancel_plan(pid)`,
`add_comment(words, on_plan, on_expense, reply_to, on_post, on_photo)`, `delete_comment(cid)`,
`nudge_about_plan(pid, who)`, `nudge_to_pay(gid, who)`,
`set_status(gid, icon, what, can_join, hours)`, `clear_status(gid)`, `join_status(sid, joining)`,
`create_poll(gid, what, choices, days)`, `vote_poll(pid, choice)`, `delete_poll(pid)`,
`create_space(gid, what, icon)`, `delete_space(sid)`, `add_post(sid, words)`, `delete_post(pid)`,
`name_member(gid, who, nick, fun_title)`, `react(icon, on_post, on_comment, on_status, on_photo)`,
`add_photo(gid, file, words, on_plan)`, `keep_photo(pid)`, `delete_photo(pid)`,
plus internal helpers
(`invite_code_hash`, `base32_encode`, `lookup_invite`, `invite_rate_limited`). What's
planned next is in the [roadmap](ROADMAP.md).

## How a screen gets its data

- `useGroupData(groupId, load)` runs a loader each time the screen gains focus, and again on `reload()`.
  Each feature's loader and writes live in `src/lib/`, for example `statuses.ts`.
- Reads go straight to the tables, filtered by RLS. Writes call a database function, then reload.
- Nothing updates live yet. Someone else's change appears when you next open the screen.
- Rules that need no network (who to list first, what counts as nudged today) are plain functions with
  Jest tests.

## Repository layout

| Path | What lives there |
| --- | --- |
| `src/app/` | Expo Router screens: `sign-in`, `setup`, `welcome`, `join`, `add-expense`, `expense`, `new-plan`, `plan`, `new-poll`, `space`, `post`, `photo`, `memories`, `group` (members, invites, settings), `privacy`, `(tabs)/` (Home, Plans, Money, Hangout) |
| `src/components/` | Shared UI: `Screen`, `Card`, form controls, comments, nudge button, who's around, settling up, emoji and colour pickers |
| `src/hooks/` | Loading a group's data when a screen gains focus, and answering a plan |
| `src/lib/` | Supabase client, session provider, one file per feature for its queries and rules, link parsing, pending links, money helpers |
| `src/lib/__tests__/` | Jest tests for the helpers |
| `supabase/migrations/` | SQL migrations: schema, RLS policies, invite functions |
| `supabase/tests/` | pgTAP tests (cross-group RLS, invite lifecycle, expenses, settlements, plans, comments, nudges, statuses) run in CI |
| `supabase/config.jsonc` | Local Supabase CLI configuration |
| `docs/` | This file, setup, configuration, status, build log, security, ADRs |
| `.github/workflows/` | CI, web deploy, Supabase keep-alive |

## Key rules

- Every row belongs to a group, and RLS checks `is_member(group_id)` on every read and write.
- Multi-row or privileged writes go through database functions with an empty `search_path`.
- Money is integer paise (`bigint`), never floats. Balances are a view over the ledger
  ([ADR 0004](adr/0004-expense-ledger.md), [ADR 0005](adr/0005-settlements.md)).
- Only the anon key ships in clients. Service role and third-party API keys live in
  Edge Function secrets and GitHub Actions secrets.
- Every redirect back into the app is explicit (`/huddle/` on the web, `huddle://` on Android).
