# Security

Huddle holds private group data: plans, money and personal status. The design goal is that
a signed-in user can only ever reach data from groups they currently belong to, and that the
database enforces this, not the client.

> This document grows with the code. Sections marked _planned_ describe designs from the
> project plan that are not implemented yet.

## Threat model (summary)

| Threat | Example | Defence |
| --- | --- | --- |
| IDOR / BOLA across groups | Changing a `group_id` in a request to read another group's expenses | Postgres RLS on every table via `is_member()`; cross-group tests in CI |
| Privilege escalation inside a group | A member promotes themselves to owner | Column-level grants: the API can only set `memberships.left_at` |
| Invite guessing or abuse | Brute-forcing invite codes | 128-bit random codes, stored hashed, expiry, max uses, revocation, rate-limited redemption (_planned_) |
| Leaked secrets | Service role key shipped in the APK | Only the anon key ships; privileged keys live in Edge Function and Actions secrets |
| Device theft or shoulder surfing | Reading amounts from a lock-screen notification | Tokens in Android Keystore (`expo-secure-store`), biometric lock on money (_planned_), lock-screen-safe push text |
| Media leaks | Guessable receipt photo URLs, GPS in EXIF | Private buckets, group-prefixed paths, storage RLS, short-lived signed URLs, EXIF stripping (_planned_) |

## Authorization: RLS and `is_member()`

- `public.is_member(gid)` and `public.is_owner(gid)` are `security definer` SQL functions with
  an empty `search_path`, so policies can check membership without recursing into RLS and
  without being hijacked by objects in other schemas.
- Membership ends with `left_at`; `is_member()` ignores ended memberships, so removing someone
  cuts access on their very next request.
- Joining a group is not possible through the table API at all. It will only happen through the
  redeem-invite Edge Function, which validates the code server-side.

See `supabase/migrations/` for the policies.

## Tests that prove it

`supabase/tests/rls_cross_group.test.sql` (pgTAP) runs in CI on every pull request. It creates
two users in two groups and checks that one cannot read, update, join or mint invites for the
other's group, and that a plain member cannot promote themselves to owner. More tables get the
same treatment as they are added.

## Secrets handling

| Secret | Where it lives |
| --- | --- |
| Supabase anon key, project URL | `.env` locally (git-ignored), GitHub Actions variables, shipped in the app |
| Supabase service role key | Edge Function secrets only |
| YouTube Data API key | Edge Function secrets only (_planned_) |

## Reporting a vulnerability

Please open a private security advisory on this repository rather than a public issue.
