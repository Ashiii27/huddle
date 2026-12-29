# Status and next steps

Where Huddle stands as of **29 December 2026**, measured against the original 16-week build
plan, and what comes next. Update this file whenever a slice lands.

## Summary

Everything a group needs to plan and pay is built. People can sign in with an email link or Google,
start a group, invite friends, plan hangouts, split expenses, settle up, comment, and nudge each other.
Stage 1 of the [roadmap](ROADMAP.md) is live on the website. Stage 2, the group's own place, has started
with the Hangout tab and who's around.

A redesign of every phone screen is finished on the branch `redesign/chits` and isn't live yet. [REDESIGN.md](REDESIGN.md) says what's
left to check.

The database enforces group isolation and the rules around it, and CI proves it on every pull request.
The Android APK on the owner's phone predates settling up, the planner and everything after them; new
builds are on hold until the owner asks for one.

## What works today

| Area | State | Where |
| --- | --- | --- |
| Email sign-in (magic link) | Working on the web. Android opens the app from the link via `huddle://`. | `sign-in.tsx`, `_layout.tsx`, `auth-links.ts` |
| Email sign-in (6-digit code) | UI is built; codes only arrive once custom SMTP is on | `sign-in.tsx` |
| Google sign-in | **Working on the web, confirmed by the owner.** Android uses an in-app browser. | `sign-in.tsx` |
| Onboarding guards | Working: sign in → name → start/join group → tabs | `_layout.tsx` |
| Profile (name) | Working; Google name pre-filled | `setup.tsx` |
| Create a group (name, emoji, colour) | Working | `welcome.tsx` |
| Invite links: create, share, list, revoke | Working (owner only) | `group.tsx`, invite migration |
| Join by link with preview | Working, including links opened before sign-up | `join.tsx`, `pending-link.ts` |
| Leave group, sign out | Working | `group.tsx` |
| Home tab | Everything waiting for you in one pile you can answer there, who's around, the next plan, today's photos, and what friends did lately | `(tabs)/index.tsx` |
| Money tab | Add an expense (equal or custom split), see balances, delete an expense. | `(tabs)/money.tsx`, `add-expense.tsx`, `expense.tsx`, `expenses.ts` |
| Settling up | Fewest payments, UPI link with the amount filled in, record as UPI or cash, undo. Not yet tried with real UPI apps. | `settle-up.tsx`, `settlements.ts` |
| UPI ID | Add, change or remove it in the group screen, from the Hangout tab | `upi-id-card.tsx` |
| Hangout Planner | Offer times and places, tick what works, optional deadline, confirm or cancel, share to WhatsApp. No notifications yet, so new plans only show on Home. | `(tabs)/plans.tsx`, `new-plan.tsx`, `plan.tsx`, `plans.ts` |
| Money helpers | Built and unit-tested (paise, rupee input, equal split, debt simplification, UPI links) | `src/lib/money.ts` |
| Privacy page | Live at `/huddle/privacy` | `privacy.tsx` |
| Comments and nudges | Working. Only show inside the app until notifications exist. | `comments.tsx`, `nudge-button.tsx`, `comments.ts`, `nudges.ts` |
| Hangout tab, who's around and moods | Working. One status each, joinable or a mood, that expires by itself. | `(tabs)/hangout.tsx`, `whos-around.tsx`, `statuses.ts` |
| Quick polls | Working. Vote from Home or Hangout, one vote each, closes after 1, 3 or 7 days. Whoever asked can delete it any time. | `polls.tsx`, `new-poll.tsx`, `polls.ts` |
| Spaces | Working. Up to 12 topic boards, with posts and comments. Text only for now. | `spaces-card.tsx`, `space.tsx`, `post.tsx`, `spaces.ts` |
| Nicknames, titles, banner | Working. Any member can name any member; the owner sets the banner. | `members-card.tsx`, `group-banner.tsx`, `people.ts` |
| Reactions | Working on posts, comments, statuses and photos. | `reactions.tsx`, `reactions.ts` |
| Photos | Working on the website. Gone after 24 hours, files deleted hourly. Phones need a new build. | `photos-card.tsx`, `photo.tsx`, `photos.ts`, `photo-files.ts`, `clean-photos` |
| Memory Wall | Working on the website. Keep your own photos, and add some to past plans. | `memories.tsx`, `photo-grid.tsx`, `plan-photos.tsx`, `add-photo.tsx` |
| Demo | Working. A made-up group with no account, kept in memory. | `demo.ts`, `demo-data.ts`, `demo-bar.tsx` |
| Profile pictures | Working on the website, or an initial without one. Phones need a new build. | `avatar.tsx`, `profile-picture.tsx`, `avatars.ts` |
| Receipts | Working on the website. A photo of the bill on an expense. Phones need a new build. | `receipt-card.tsx`, `receipts.ts` |
| Money history | Who added, deleted, paid and undid what, and when. | `money-history.tsx`, `money-history.ts` |
| Database tests | 409 pgTAP checks: cross-group, invites, ending a membership, expenses, settlements, UPI IDs, plans, comments, nudges, statuses, polls, spaces, nicknames, reactions, photos, profile pictures, receipts | `supabase/tests/` |
| Android APK | Built with EAS and confirmed working on a phone by the owner | `eas.json` |
| CI, web deploy, keep-alive | All running | `.github/workflows/` |

## Against the build plan

| Plan item | State | Notes |
| --- | --- | --- |
| **Week 1: Skeleton** | Done | Repo, Expo Router + TS, ESLint, tabs, first migration with RLS + pgTAP, CI green. Not done: a development build (an APK runs on a phone, but without developer tools), Prettier, design tokens beyond the template theme. |
| **Week 2: Auth and groups** | Mostly done | Email sign-in, name setup, create group, invite links, join via deep link, cloud Supabase, keep-alive, Pages deploy. **Changed:** invites are database functions, not a `redeem-invite` Edge Function (ADR 0002). **Added:** Google sign-in and privacy page. **Not done:** the `db-deploy` workflow (migrations are applied by hand with `supabase db push` for now). |
| Week 3: Money core | Done | Expenses, balances, the Home card, receipt photos and a history of changes. |
| Week 4: Settle up + first APK | Mostly done | Settling up and the first APK are built. Not done: trying GPay, PhonePe and Paytm on a phone, money audit log, confetti. |
| Week 5: Hangout Planner | Mostly done | Times, places, votes, deadlines and confirming. Not done: picking a custom start time. |
| Weeks 6 to 16 | Not started | |

## Open items and known limitations

1. **Email is rate-limited and has no code.** The built-in Supabase sender allows about 2 auth
   emails an hour for the whole project, and the email carries only a link. Google sign-in
   covers this for now.
   *Fix:* get Brevo's account review cleared, or switch to Gmail SMTP; then re-add
   `{{ .Token }}` to the templates and raise the hourly limit
   ([SETUP.md §8](SETUP.md#8-set-up-custom-smtp-optional-recommended)).
2. **The Android app doesn't update itself.** Each new version needs a new APK build and a
   reinstall ([SETUP.md §12](SETUP.md#12-build-the-android-apk)).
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

The plan changed on 28 December 2026; [ROADMAP.md](ROADMAP.md) has the stages. The table above
measures against the old 16-week plan and is kept as a record.

**Stage 1 is done.** Home shows what's happening and lets you answer a plan in place, adding an expense
needs only what and how much, and plans can be shared to WhatsApp. Plans and expenses have comments
with replies, and people can be nudged to answer or pay, once a day.

**Stage 2 has started:**

- Done: the Hangout tab, who's around, moods, quick polls, spaces, nicknames, titles, the group banner, reactions, photos that disappear, the Memory Wall, and a demo.
- Left: group personality, disappearing photos, and reactions.

**The redesign has started** ([ADR 0017](adr/0017-chits.md), and [where it stands](REDESIGN.md)). Done: the shared pieces every screen uses, both tab bars, and Home.
Left, in order: Money and settling up; Plans, a plan and making one; Hangout; photos and the Memory Wall; sign-in, setup, welcome
and join; everything else. The app icon and splash screen need a new APK.

Smaller jobs to fit in along the way:

1. **Email sending:** chase Brevo support, or set up Gmail SMTP. Then add codes back to the
   emails and raise the hourly limit.
2. Pay a real bill with GPay, PhonePe and Paytm when the next APK is built.
3. `db-deploy` workflow so merged migrations reach Supabase automatically.
4. Add a license.
