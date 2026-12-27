# Status and next steps

Where Huddle stands as of **27 December 2026**, measured against the 16-week build plan, and
what comes next. Update this file whenever a slice lands.

## Summary

Phase 1a (setup: weeks 1 and 2 of the plan) is essentially done, a little ahead of schedule.
People can sign in with an email link or with Google, pick a name, start a group, invite
friends with a link, and join. The database enforces group isolation and the invite rules, and
CI proves it on every pull request. The web demo is live. No Android APK has been built yet,
and of the Phase 1b features only shared expenses and balances exist so far; settling up, plans,
notifications and demo mode don't.

## What works today

| Area | State | Where |
| --- | --- | --- |
| Email sign-in (magic link) | Working on the web. Android opens the app from the link via `huddle://` (built, not yet tested on a real APK). | `sign-in.tsx`, `_layout.tsx`, `auth-links.ts` |
| Email sign-in (6-digit code) | UI is built; codes only arrive once custom SMTP is on | `sign-in.tsx` |
| Google sign-in | **Working on the web, confirmed by the owner.** Android flow built (in-app browser), not yet tested on a device. | `sign-in.tsx` |
| Onboarding guards | Working: sign in → name → start/join group → tabs | `_layout.tsx` |
| Profile (name) | Working; Google name pre-filled | `setup.tsx` |
| Create a group (name, emoji, colour) | Working | `welcome.tsx` |
| Invite links: create, share, list, revoke | Working (owner only) | `(tabs)/group.tsx`, invite migration |
| Join by link with preview | Working, including links opened before sign-up | `join.tsx`, `pending-invite.ts` |
| Leave group, sign out | Working | `(tabs)/group.tsx` |
| Home tab | Shows group identity and what you owe or are owed; "Next plan" is a placeholder | `(tabs)/index.tsx` |
| Money tab | Add an expense (equal or custom split), see balances, delete an expense. No settling up yet. | `(tabs)/money.tsx`, `add-expense.tsx`, `expenses.ts` |
| Plans tab | Placeholder | `(tabs)/plans.tsx` |
| Money helpers | Built and unit-tested (paise, rupee input, equal split, debt simplification, UPI links). Debt simplification and UPI links are not wired to UI. | `src/lib/money.ts` |
| Privacy page | Live at `/huddle/privacy` | `privacy.tsx` |
| Database tests | 64 pgTAP checks: cross-group, invites, ending a membership, expenses | `supabase/tests/` |
| CI, web deploy, keep-alive | All running | `.github/workflows/` |

## Against the build plan

| Plan item | State | Notes |
| --- | --- | --- |
| **Week 1: Skeleton** | Done | Repo, Expo Router + TS, ESLint, tabs, first migration with RLS + pgTAP, CI green. Not done: a dev build on a phone (no EAS setup yet), Prettier, design tokens beyond the template theme. |
| **Week 2: Auth and groups** | Mostly done | Email sign-in, name setup, create group, invite links, join via deep link, cloud Supabase, keep-alive, Pages deploy. **Changed:** invites are database functions, not a `redeem-invite` Edge Function (ADR 0002). **Added:** Google sign-in and privacy page. **Not done:** avatar and UPI ID in profile setup (columns exist), the `db-deploy` workflow (migrations are applied by hand in SQL Editor for now). |
| Week 3: Money core | Mostly done | Expenses, balances and the Home card. Not done: receipt photos. |
| Week 4: Settle up + first APK | Not started | Next up |
| Weeks 5 to 16 | Not started | |

## Open items and known limitations

1. **Email is rate-limited and has no code.** The built-in Supabase sender allows about 2 auth
   emails an hour for the whole project, and the email carries only a link. Google sign-in
   covers this for now.
   *Fix:* get Brevo's account review cleared, or switch to Gmail SMTP; then re-add
   `{{ .Token }}` to the templates and raise the hourly limit
   ([SETUP.md §8](SETUP.md#8-set-up-custom-smtp-optional-recommended)).
2. **Android hasn't run on a real device yet.** The `huddle://` return for email links and
   Google sign-in is built and unit-tested but needs a dev build or APK to verify.
3. **Migrations are applied by hand.** Apply each one before merging
   the screens that need it, because merging deploys the web app. A `db-deploy` workflow
   (`supabase db push` with an access token secret) is planned.
4. **No license.** Expo's template license was removed; the owner should pick one (MIT is
   common for portfolio projects).
5. **GitHub Contributors sidebar** may still show an old cached co-author from the rewritten
   scaffold commit. The commit history itself is clean.
6. **Spare Supabase project.** "Ashiii27's Project" (Ireland, empty) uses one of the Free
   plan's 2 active project slots. Pause or delete it if not needed.
7. **One group per account in the UI.** The schema supports many; the app shows the most
   recently joined group. This is intentional until Phase 4.
8. A comment in the first migration still says joining happens through "the redeem-invite Edge
   Function"; it actually happens through `redeem_invite()` (ADR 0002). Migrations aren't
   edited after they're applied, so this stays as a known stale comment.

## Next steps

In order:

1. **Email sending:** chase Brevo support, or set up Gmail SMTP. Then add codes back to the
   emails and raise the hourly limit.
2. **EAS and a development build:** add `eas.json` with `development`, `preview` (APK) and
   `production` profiles, set the Supabase variables in EAS, build a dev client, and test
   email-link and Google sign-in on a real Android phone.
3. **Finish week 3:** receipt photos in a private `receipts` bucket with `{group_id}/` paths,
   with cross-group tests for the bucket.
4. **Week 4, Settle up:** debt simplification on the balances view, UPI deep-link settle
   (test GPay, PhonePe, Paytm), `settlements` with a "paid in cash" option, money audit log
   trigger, haptics and confetti. **First APK to friends.**
5. Profile extras (avatar, UPI ID) before settle-up needs them.
6. `db-deploy` workflow so merged migrations reach Supabase automatically.
7. Add a license.

After that the plan continues with the Hangout Planner (week 5) and notifications plus the
"Try demo" mode (week 6), ending Phase 1 with the MVP gate: one real hangout planned and one
real bill settled in the app.
