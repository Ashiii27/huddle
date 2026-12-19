# ADR 0002: Invite codes are minted and redeemed by database functions, not an Edge Function

- Status: accepted
- Date: 2026-12-19

## Context

The plan said invites would be redeemed "through an Edge Function". Redemption has to run with
more rights than the caller: a person who is not yet a member must be able to look up an invite
and add their own membership, which RLS deliberately forbids through the table API.

An Edge Function would do that with the service role key. That means one more deployable, a
privileged secret to manage, a cold start on the join screen, and a second place (TypeScript)
where the membership rules live.

## Decision

Invites are handled by `security definer` Postgres functions in
`supabase/migrations/20261219010000_invite_redemption.sql`, called over the normal API with the
user's own JWT:

- `create_invite(gid)`: owner only. Generates 16 bytes from `gen_random_bytes`, base32-encodes
  them (26 characters), stores only the sha256 hash and returns the plain code once.
- `preview_invite(code)`: group name, emoji, colour and member count, for a valid code only.
- `redeem_invite(code)`: checks revocation, expiry and uses under a row lock, then adds (or
  reactivates) the caller's membership as a plain `member`.
- Every failed lookup is logged in `invite_attempts`; 10 failures in an hour lock preview and
  redeem for that user until the hour passes.
- The table API can no longer insert invites or change their counters; owners may only set
  `revoked_at`.

Each function has an empty `search_path`, schema-qualified references and explicit `grant
execute ... to authenticated` only.

## Consequences

- No service role key is needed for Phase 1, and the rules live next to the RLS they rely on,
  covered by the same pgTAP tests in CI.
- Zero extra cost and no cold start.
- Rate limiting is per user, not per IP. Anyone can make accounts, but each needs an inbox and
  Supabase Auth's own sign-up limits apply, and 128-bit codes are not guessable at any rate.
- If redemption later needs things Postgres can't do (for example push notifications to the
  owner), an Edge Function can call `redeem_invite` or the notification can come from a trigger.
