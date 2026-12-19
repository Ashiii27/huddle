# Architecture

```mermaid
flowchart LR
  subgraph Clients
    A[Android app<br/>React Native + Expo]
    W[Web demo<br/>Expo web on GitHub Pages]
    G[Home-screen widgets<br/>Kotlin + Jetpack Glance]
  end
  subgraph Supabase["Supabase (free tier)"]
    AUTH[Auth<br/>email OTP / magic link]
    DB[(Postgres<br/>RLS on every table)]
    RT[Realtime]
    ST[Storage<br/>private buckets]
    FN[Edge Functions<br/>invites, push, track matching]
    CRON[pg_cron jobs<br/>nudges, demo reset]
  end
  YT[YouTube Data API v3]
  PUSH[Expo push / FCM]

  A -- anon key + user JWT --> AUTH & DB & RT & ST
  W -- anon key + user JWT --> AUTH & DB
  A -- writes snapshot --> G
  A & W --> FN
  FN -- service role, server only --> DB
  FN -- API key, server only --> YT
  FN --> PUSH --> A
  CRON --> DB
```

## Repository layout

| Path | What lives there |
| --- | --- |
| `src/app/` | Expo Router screens (each file is a route) |
| `src/components/` | Shared UI components |
| `src/lib/` | Supabase client, money helpers (paise, debt simplification, UPI links) |
| `supabase/migrations/` | SQL migrations: schema, RLS policies, helper functions |
| `supabase/tests/` | pgTAP tests, including the cross-group RLS tests run in CI |
| `supabase/functions/` | Edge Functions (Deno) |
| `docs/` | Architecture, security write-up, ADRs |
| `.github/workflows/` | CI, web deploy, Supabase keep-alive |

## Key rules

- Every row belongs to a group, and RLS checks `is_member(group_id)` on every read and write.
- Money is integer paise (`bigint`), never floats. Balances are a view over the ledger.
- Only the anon key ships in clients. Service role and third-party API keys live in
  Edge Function secrets and GitHub Actions secrets.
