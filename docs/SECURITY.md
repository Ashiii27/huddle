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
| Invite guessing or abuse | Brute-forcing invite codes | 128-bit random codes, stored hashed, expiry, max uses, revocation, 10 failed lookups an hour per user |
| Leaked secrets | Service role key shipped in the APK | Only the anon key ships; privileged keys live in Edge Function and Actions secrets |
| Device theft or shoulder surfing | Reading amounts from a lock-screen notification | Tokens in Android Keystore (`expo-secure-store`), biometric lock on money (_planned_), lock-screen-safe push text |
| Media leaks | Guessable receipt photo URLs, GPS in EXIF | Private buckets, group-prefixed paths, storage RLS, short-lived signed URLs, EXIF stripping |

## Authorization: RLS and `is_member()`

- `public.is_member(gid)` and `public.is_owner(gid)` are `security definer` SQL functions with
  an empty `search_path`, so policies can check membership without recursing into RLS and
  without being hijacked by objects in other schemas.
- Membership ends with `left_at`; `is_member()` ignores ended memberships, so removing someone
  cuts access on their very next request.
- Ending a membership is one-way through the API: an ended row can't be reopened by the person or
  the owner. Coming back takes a new invite (`supabase/tests/membership_end.test.sql`).
- Joining a group is not possible through the table API at all. It only happens through the
  `redeem_invite` database function, which validates the code server-side (see below).

## Invites

Design record: [ADR 0002](adr/0002-invites-as-database-functions.md).

- **Entropy:** 16 random bytes from `gen_random_bytes` (pgcrypto), base32 encoded to 26
  characters. Guessing one is not a realistic attack.
- **Stored hashed:** only `sha256(code)` is kept in `invites.code_hash`. The plain code is
  returned once, to the owner who minted it, and a database leak does not leak working links.
- **Limits:** each link expires after 7 days (configurable, 1 to 30) and works for up to 10
  people. Owners can revoke a link at any time; the table API lets them change nothing else.
- **Rate limiting:** every lookup of a code that doesn't exist is logged per user in
  `invite_attempts`, which clients cannot read or write. After 10 in an hour, preview and
  redeem refuse that user until the hour passes, even for a valid code.
- **Least privilege:** a joiner always becomes a plain `member`. Redeeming while already a member
  is a no-op that does not use up the link. Preview reveals only the group's name, emoji, colour
  and size, and only for a valid code.

## Money

Design records: [ADR 0004](adr/0004-expense-ledger.md), [ADR 0005](adr/0005-settlements.md).

- Members can read their group's expenses, shares and balances. Nobody can write those tables
  through the API; `create_expense` and `delete_expense` check membership and totals first.
- Shares must add up to the expense, in whole paise, and everyone on it must be a current member.
- Deleting keeps the record and who deleted it. Only the person who added the expense or the
  group owner can delete it.
- Only the two people in a payment can record or undo it, through `create_settlement` and
  `undo_settlement`. A payment can't be more than is owed, and undoing keeps the record.
- `group_balances` is a `security_invoker` view, so it obeys the caller's RLS.
- A UPI ID is optional and visible only to people who share a group with you.

## Plans

Design record: [ADR 0006](adr/0006-hangout-plans.md).

- Members can read their group's plans and see who voted for what. Every write goes through
  `create_plan`, `answer_plan`, `confirm_plan` or `cancel_plan`; nobody can vote as someone else.
- Only the person who made a plan or the group owner can confirm or cancel it, and answers are
  refused once voting has closed.

## Comments and nudges

Design record: [ADR 0007](adr/0007-comments-and-nudges.md).

- Members can read their group's comments. Writes go through `add_comment` and `delete_comment`, so
  nobody can comment as someone else, and a reply can't point at another plan, expense or group.
- Only the author or the group owner can delete a comment, and deleting removes the text itself.
- Nudge limits are enforced in `nudge_about_plan` and `nudge_to_pay`, not in the app. Clients can't
  delete a nudge to get around them.
- A nudge about money is readable only by the two people involved.

## Statuses

Design record: [ADR 0008](adr/0008-one-status-that-expires.md).

- A status says only what the person chose to say. No location is asked for, used or stored.
- Only current members can read one, and only until it ends. The read policy checks the end time, so an
  expired status is unreadable even to someone calling the API directly.
- There's no history: setting or clearing a status deletes the last one and who joined it.
- Writes go through `set_status`, `clear_status` and `join_status`, so nobody can set someone else's
  status or join on their behalf.

## Polls

Members can read their group's polls and who voted for what. Votes go through `vote_poll`, so nobody can vote as
someone else, twice, or after a poll closes ([ADR 0009](adr/0009-quick-polls.md)).

## Spaces

Members can read every space in their group; there are no private ones. Posts are written through `add_post`, so nobody
can post as someone else. Deleting a space with posts in it is the group owner's alone, because it removes other
people's words ([ADR 0010](adr/0010-spaces.md)).

## Photos

- Files are in a private bucket. You can open one only while you can see its row, so outsiders never can, and nobody can
  after 24 hours. Links last an hour.
- You can upload only into your own folder in your own group: JPEGs up to 2 MB, 30 a day.
- Location and other hidden details are removed on the phone, before upload.
- Only whoever shared a photo can keep it for longer ([ADR 0014](adr/0014-memory-wall.md)).
- The `clean-photos` Edge Function deletes dead files every hour. It holds the project's secret key, which Supabase gives to
  functions and never leaves the server. Anyone can call it, but it takes no input and deletes only what has expired
  ([ADR 0013](adr/0013-photos-that-disappear.md)).

## Reactions

Members see who reacted to what. Reactions go through `react`, so nobody can react as someone else, and those on a status
disappear with it ([ADR 0012](adr/0012-reactions.md)).

## Names

Any member can give any member a nickname, so names can't be proof of who someone is. A nickname can't match another
member's name or nickname, and UPI payments always use the real name ([ADR 0011](adr/0011-group-personality.md)).
Owners can edit a group's name, emoji, colour and motto, and no other column.

## Profile pictures

Private files, like photos ([ADR 0016](adr/0016-files-follow-rows.md)). You can open one only if you can read the profile that
points to it: your own, or someone's you share a group with. A profile can only point into its owner's folder, so
nobody can open a file by claiming it. Changed and removed pictures are deleted within a couple of hours.

## Receipts

Private files that only the group can open. A receipt can be changed by whoever added or paid the expense and by the group
owner, and only by uploading a new file themselves. It never changes the amount. Deleting the expense deletes the
file.

## The demo

It runs in memory on the visitor's device and sends nothing to the server, so there's no anonymous access to protect
([ADR 0015](adr/0015-demo-in-memory.md)). It has no token, so even a mistake couldn't reach real data.

## Authentication

Design record: [ADR 0003](adr/0003-sign-in-methods.md).

- **Passwordless only:** no passwords to reuse, phish or leak. Two methods, both through
  Supabase Auth:
  - **Email:** a one-time magic link; a 6-digit code as well once custom SMTP is enabled
    (Supabase's built-in sender can't carry codes).
  - **Google:** Supabase's Google provider. Only the `openid`, `email` and `profile` scopes are
    requested, which is also why the published consent screen needs no Google verification.
    The OAuth client secret lives only in Supabase; the app never sees it.
- **Explicit redirects:** every sign-in passes its return URL (`<origin>/huddle/` on the web,
  `huddle://` on Android), and Supabase only accepts URLs on its Redirect URLs allowlist
  (`https://ashiii27.github.io/huddle/**`, `huddle://**`). Relying on the `Referer` fallback
  sent people to the wrong page; see [BUILD_LOG.md](BUILD_LOG.md#issue-2-sign-in-link-opened-a-github-pages-404).
- **Token handling on Android:** the return URL's fragment carries `access_token` and
  `refresh_token`; `src/lib/auth-links.ts` parses them and the app calls `setSession`. Link
  errors (expired, already used) are read from the same fragment and not treated as sessions.
- **Session storage:** Android Keystore through `expo-secure-store`; on the web, supabase-js
  keeps the session in `localStorage`.
- **Onboarding guards:** steps are enforced by navigation guards (`Stack.Protected`): screens for
  later steps don't exist until the earlier steps are done. The database enforces the real rules
  either way.
- **Email abuse limits:** Supabase Auth rate-limits sign-in emails (about 2 an hour on the
  built-in sender; configurable with custom SMTP). The app shows a friendly message when the
  limit is hit.

See `supabase/migrations/` for the policies.

## Tests that prove it

`supabase/tests/rls_cross_group.test.sql` (pgTAP) runs in CI on every pull request. It creates
two users in two groups and checks that one cannot read, update, join or mint invites for the
other's group, and that a plain member cannot promote themselves to owner. More tables get the
same treatment as they are added.

`supabase/tests/invites.test.sql` covers the invite lifecycle: codes are 26 base32 characters and
never stored in plain text, owners can't rewrite counters or choose a hash, non-owners can't mint
or list invites, joining reveals the group only after redemption, repeat redemption doesn't use
a seat, full, revoked and expired links are refused, and 10 wrong guesses lock a user out.

`supabase/tests/expenses.test.sql` covers shared money: wrong totals, negative or fractional paise,
outsiders and former members on an expense, direct writes, who may delete, balances summing to
zero, and one group being unable to read, add to or delete another's expenses.

`supabase/tests/settlements.test.sql` covers payments: overpaying, recording twice, recording or
undoing someone else's, direct writes, former members, and one group being unable to read or
change another's payments.

`supabase/tests/plans.test.sql` covers plans: bad times and places, answering and changing an answer,
late answers, who may confirm or cancel, direct writes, former members, and one group being unable
to read or change another's plans.

## Secrets handling

| Secret | Where it lives |
| --- | --- |
| Supabase anon key, project URL | `.env` locally (git-ignored), GitHub Actions variables, shipped in the app |
| Supabase service role key | Not used yet; when needed, Edge Function secrets only |
| Google OAuth client secret | Supabase → Authentication → Providers → Google only |
| SMTP credentials (Brevo key / Gmail app password) | Supabase → Authentication → SMTP Settings only |
| Supabase database password | Generated by Supabase, never viewed or stored |
| YouTube Data API key | Edge Function secrets only (_planned_) |

Every one of these secrets was generated and pasted by the project owner directly into the
dashboard that needs it. None has been written into chat, code, CI logs or docs.

## Privacy

A public privacy page lives at `/huddle/privacy` (`src/app/privacy.tsx`). It says what is
collected (email, chosen name, and Google name and email for Google sign-in), that only members
of your groups can see group data, that data is stored in Supabase in Mumbai, that only basic
Google scopes are requested, and how to leave a group or ask for deletion.

## Reporting a vulnerability

Please open a private security advisory on this repository rather than a public issue.
