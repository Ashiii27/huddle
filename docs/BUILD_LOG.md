# Build log

The story of how Huddle got to where it is: what was built, in what order, which decisions were
made along the way and why, and every problem hit and how it was fixed. Times are IST
(UTC+5:30).

- Live configuration: [CONFIGURATION.md](CONFIGURATION.md)
- How to reproduce the setup: [SETUP.md](SETUP.md)
- Where things stand and what's next: [STATUS.md](STATUS.md)

## Timeline

| When (IST) | What happened |
| --- | --- |
| 18 Dec, evening | Project context rewritten as v2 and a 16-week build plan written. Platform switched from a PWA to React Native + Expo. Music tab switched from the Spotify API to "now playing" + YouTube Data API. |
| 19 Dec, 11:15 | Empty `Ashiii27/huddle` repo created by the owner. |
| 19 Dec, 11:25 | Scaffold pushed to `main`: Expo app with tabs, first migration with RLS, pgTAP tests, CI, Pages deploy, keep-alive, docs. CI green on the first run. |
| 19 Dec, 11:35 | Scaffold commit rewritten so the owner is the only author, and force-pushed; rule added to `AGENTS.md`. |
| 19 Dec, 11:48 to 11:58 | Supabase project `huddle` created in Mumbai; migration applied; Auth URLs set; GitHub variables added; web demo redeployed and live. |
| 19 Dec, 12:03 to 12:15 | Phase 1 slice built: sign-in, profile, create group, invites, join. [PR 1](https://github.com/Ashiii27/huddle/pull/1) opened, CI green. |
| 19 Dec, 12:16 to 12:20 | Invite migration applied to live Supabase. Templates found to be locked; sign-in link made to open the Android app; `huddle://**` added to Redirect URLs. |
| 19 Dec, 12:26 to 12:40 | Brevo SMTP set up and the code added to the emails. Blocked by Brevo (IP block, then account not activated). Switched back to the built-in sender. |
| 19 Dec, 12:42 | **PR 1 merged.** |
| 19 Dec, 22:18 | First real web sign-in: the email link lands on a GitHub Pages 404. Brevo account found "Under review". |
| 19 Dec, 22:24 | **[PR 2](https://github.com/Ashiii27/huddle/pull/2) merged**: sign-in always tells Supabase where to return. |
| 19 Dec, 22:27 | Second attempt still 404s: the browser was running the cached old build. Hourly email limit reached. |
| 19 Dec, 22:33 | "Continue with Google" added in [PR 3](https://github.com/Ashiii27/huddle/pull/3). |
| 19 Dec, 22:39 to 23:05 | Google Cloud project `huddle-518217` set up: consent screen, OAuth client, Supabase provider, privacy page, branding, published. |
| 19 Dec, 23:01 | **PR 3 merged** (Google sign-in and `/privacy`). |
| 19 Dec, 23:15 | Owner confirms Google sign-in works on the live web demo. |
| 19 Dec, 23:27 | **[PR 4](https://github.com/Ashiii27/huddle/pull/4) merged**: everything built so far documented. |
| 27 Dec, 21:12 | **[PR 5](https://github.com/Ashiii27/huddle/pull/5) and [PR 6](https://github.com/Ashiii27/huddle/pull/6) merged**: ending a membership is final, and shared expenses. |
| 27 Dec, 22:06 | **[PR 7](https://github.com/Ashiii27/huddle/pull/7) merged**: EAS set up. The first APK works on the owner's phone. |
| 27 Dec, 22:48 | **[PR 8](https://github.com/Ashiii27/huddle/pull/8) merged**: settling up over UPI or in cash. |
| 27 Dec, 23:05 | **[PR 9](https://github.com/Ashiii27/huddle/pull/9) merged**: the Hangout Planner. |
| 28 Dec | The plan is rewritten as a [roadmap](ROADMAP.md): one idea from each app people love, and no chat. |
| 28 Dec, evening | **[PR 10](https://github.com/Ashiii27/huddle/pull/10) merged**: a lighter Home, comments, nudges and WhatsApp sharing. Stage 2 started. |

## Stage 1: Planning (18 Dec)

The original project context (v1) described a PWA. Rewriting it as v2 locked in the decisions
below, recorded in the project context doc and, where they're expensive to reverse, as ADRs.

| Decision | Why |
| --- | --- |
| **React Native + Expo instead of a PWA** ([ADR 0001](adr/0001-expo-over-pwa.md)) | The whole friend group is on Android. Widgets, haptics, actionable push and reading "now playing" need native code. One Expo codebase also exports a web build for the interview demo. |
| **Android only, sideloaded APK from EAS Build** | No Apple fee ($99/yr) or store review. iOS stays a build-and-signing task later, not a rewrite. |
| **Supabase free tier** | Auth, Postgres, Realtime, Storage and Edge Functions in one place, so time goes into features. Postgres RLS is the core of the security story. |
| **Every row belongs to a group; RLS checks `is_member()`** | One rule defends against IDOR/BOLA everywhere, and it can be proven with cross-group tests in CI. |
| **Money as integer paise** | No floating-point rounding errors in balances. |
| **Zero cost** | Student project; free tiers only until real usage proves otherwise. |
| **Music: "now playing" + YouTube Data API instead of Spotify** | In 2026 Spotify cut Development Mode apps to 5 users and requires the developer to have Premium. The replacement reads the track from any player via Android's MediaSession / NotificationListenerService, matches it to a YouTube video ID through the official YouTube Data API in an Edge Function (key server-side, results cached), and "Listen too" opens it in YT Music. No scraping or unofficial APIs, which would break ToS and undercut the security story. |

## Stage 2: Repository scaffold (19 Dec morning)

**What was built** (commit `91aca34`, "Scaffold Huddle"):

- **App:** Expo SDK 58, TypeScript, Expo Router, with Home, Plans and Money tabs. Supabase
  client that keeps session tokens in the Android Keystore through `expo-secure-store`
  (localStorage on the web).
- **Money helpers** (`src/lib/money.ts`) with unit tests: INR formatting from paise, equal
  split that distributes leftover paise fairly, fewest-payments debt simplification, and UPI
  deep links (`upi://pay?...`).
- **Database:** `20261219000000_init_groups.sql` with `profiles`, `groups`, `memberships` and
  `invites`; `is_member()` / `is_owner()` as `security definer` helpers with an empty
  `search_path`; a trigger that makes a group's creator its owner; RLS on every table.
- **Tests:** `supabase/tests/rls_cross_group.test.sql` (pgTAP) with two users in two groups
  trying to cross the boundary.
- **Automation:** CI (lint, typecheck, Jest, pgTAP on a local Supabase stack), the Pages
  deploy, and the daily Supabase keep-alive.
- **Docs:** README with badges, `SECURITY.md`, `ARCHITECTURE.md` with a Mermaid diagram, ADR
  0001, and `AGENTS.md` with project rules.

**Bugs the tests caught before anything shipped:**

1. **Creating a group failed.** `insert ... returning` on `groups` is checked against the
   select policy *before* the after-insert trigger has added the owner's membership, so
   `is_member()` was still false. Fix: the select policy also allows
   `created_by = auth.uid()`.
2. **A member could make themselves owner.** The update policy let members edit their own
   membership row (so they can leave), which also let them set `role = 'owner'`. Fix:
   column-level grants. Through the API, a membership row can only have `left_at` changed.

**Other changes:**

- Expo's template `LICENSE` was removed because it named Expo as the copyright holder. A
  license of the owner's choosing is still to be added.
- The first deploy failed only at the Pages step because Pages wasn't enabled yet; setting
  **Source = GitHub Actions** fixed it.

**Commit authorship clean-up.** The scaffold commit originally carried co-author trailers,
which added an extra name to the repo's contributors. The commit was rewritten with the owner as
the only author and committer and force-pushed. `main` has been clean since, and `AGENTS.md`
forbids co-author and "generated with" lines in commits and PRs. GitHub's Contributors sidebar
caches contributors separately and can lag for up to a day; if it never clears, recreating the
repo and pushing the clean history is the guaranteed fix.

## Stage 3: Supabase setup (19 Dec, 11:48 to 11:58)

Done through the owner's browser:

1. Created project `huddle` (Free, Mumbai `ap-south-1`) in the "Huddle" organization. Mumbai
   is the closest region to the users.
2. Ran the first migration in SQL Editor with no errors and saved the query.
3. Email sign-in was already on. Set the **Site URL** to `https://ashiii27.github.io/huddle/`
   and added `https://ashiii27.github.io/huddle/**` to Redirect URLs.
4. Added `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` as GitHub Actions
   **variables** (they're public by design). The keep-alive workflow started working at the
   same time.
5. Re-ran **Deploy web demo**; the site came up connected to Supabase.

Deliberately not done: the service_role key was never opened or copied, and the database
password was never viewed.

## Stage 4: Sign-in, groups and invites, [PR 1](https://github.com/Ashiii27/huddle/pull/1) (19 Dec)

**What was built:**

- **Onboarding as a chain of guards** (`src/app/_layout.tsx`). Each step is an Expo Router
  `Stack.Protected` screen that only exists while its condition holds: sign in → pick a name
  (`setup`) → start or join a group (`welcome`) → tabs. Nobody can deep-link past a step.
- **Sign-in** (`sign-in.tsx`): passwordless email. The "Check your email" screen accepts a
  6-digit code (`verifyOtp`) and the link in the email also works.
- **Welcome** (`welcome.tsx`): "Start a group" (name, emoji, colour) or "Got an invite?"
  (paste a link or code).
- **Group tab** (`(tabs)/group.tsx`): member list with the owner marked; owners create
  invite links (share sheet on Android, share or copy on the web), see uses and expiry, and
  cancel links; Sign out; Leave group for non-owners.
- **Join** (`join.tsx`): `/join?code=...` previews the group (emoji, name, member count)
  before you tap Join. An invite opened before sign-in is remembered
  (`src/lib/pending-invite.ts`) and reopened after onboarding.
- **Invite database functions** (`20261219010000_invite_redemption.sql`): see below.
- **Tests:** `supabase/tests/invites.test.sql`, 22 pgTAP checks of the whole invite lifecycle;
  Jest tests for invite-link parsing. The web export was also driven end to end in Chromium
  against a mocked Supabase.

**Decision: invites as database functions, not an Edge Function**
([ADR 0002](adr/0002-invites-as-database-functions.md)). The plan said redemption would go
through an Edge Function with the service role key. Instead, `create_invite`,
`preview_invite` and `redeem_invite` are `security definer` Postgres functions called with
the user's own JWT. That means no privileged key to manage, nothing extra to deploy, no cold
start on the join screen, and the membership rules sit next to the RLS they depend on,
covered by the same tests.

Invite design in short: 128-bit random codes, base32 (26 characters), stored only as sha256
and shown once; 7-day expiry and 10 uses by default; owners can revoke; a joiner always
becomes a plain member; joining again is a no-op that doesn't use a seat; 10 failed lookups
in an hour lock preview and redeem for that user.

### Issue 1: Sign-in emails and Brevo

**Problem 1, locked templates.** After applying the invite migration live, the next step was
adding the 6-digit code (`{{ .Token }}`) to the email templates. Supabase doesn't allow
editing templates while using its built-in sender. The default email has only a link, and on
Android that link opened a web page instead of the app, so the Android app had no way to sign
anyone in.

**Fix (two parts, owner chose "do both"):**

1. *Link opens the app* (commit `33a4b16`). On Android the app now asks Supabase to redirect
   to `huddle://`, and `useSignInLink` in `_layout.tsx` reads `access_token` and
   `refresh_token` from the URL fragment (`src/lib/auth-links.ts`) and starts the session.
   `huddle://**` was added to Supabase Redirect URLs. Works with the default email.
2. *Custom SMTP through Brevo*, which also lifts the ~2 emails/hour limit. The owner created
   the Brevo account, verified a sender and their phone, and generated the SMTP key (secrets
   are pasted only by the owner). Supabase SMTP was filled in (`smtp-relay.brevo.com:587`,
   sender name "Huddle"), and both templates were edited to include the code.

**Problem 2, Brevo rejected the test email: "Unauthorized IP address".** Brevo blocks SMTP
from IPs it hasn't seen. Supabase sends from many servers and publishes no fixed list, so an
allowlist would break silently. **Fix:** IP blocking for SMTP keys was deactivated (owner's
choice). The SMTP key alone protects sending, and it lives only in Supabase.

**Problem 3, "Your SMTP account is not yet activated".** Brevo manually activates new free
accounts for transactional email. Until then nothing could be sent, so nobody could sign in.
**Fix:** switched Supabase back to its built-in sender so sign-in worked again (link only,
~2/hour). Side effect: turning custom SMTP off reset both templates to the defaults and
probably cleared the saved key.

**Problem 4, "Under review" (found at 22:18).** Brevo had put the account under a
compliance review, common for brand-new accounts that send from a Gmail address. **Status:**
waiting on Brevo support. Fallback: Gmail SMTP with an app password (~500/day). Until then the
built-in sender is enough for testing.

## Stage 5: Fixing the 404, [PR 2](https://github.com/Ashiii27/huddle/pull/2) (19 Dec evening)

### Issue 2: Sign-in link opened a GitHub Pages 404

**Symptom.** The magic-link email arrived, but clicking it landed on "There isn't a GitHub
Pages site here".

**Investigation.** Supabase's auth log showed the sign-in itself succeeded at 22:18. The
redirect went to `https://ashiii27.github.io/` instead of `https://ashiii27.github.io/huddle/`.
Supabase settings were correct.

**Cause.** On the web, `signInWithOtp` was called without `emailRedirectTo`. Supabase then
falls back to the request's `Referer` header, which browsers trim to the bare origin. That
origin is on the Site URL's host, so Supabase accepted it. The app lives under `/huddle/`,
and the root of the Pages domain has nothing on it.

**Fix** (commit `3446523`). Sign-in always passes the redirect: on the web,
`window.location.origin` plus the `/huddle` base path; on Android, `huddle://`. Verified in
Chromium that the `/otp` request carries `redirect_to=<origin>/huddle/`.

**Follow-up: it still 404'd at 22:27.** That email was requested about 90 seconds after the
fix went live. GitHub Pages lets browsers cache pages for up to 10 minutes, so the old build
sent the request. The live site was confirmed to have the new code, and a link pointing at
`/huddle/` landed in the app. Lesson: **hard-refresh after a deploy, and request a fresh
email**, because old emails keep their old redirect.

**Side effect: rate limit.** Those two attempts used the built-in sender's 2 emails for that
hour, one more reason to add another way to sign in.

## Stage 6: Google sign-in and privacy page, [PR 3](https://github.com/Ashiii27/huddle/pull/3) (19 Dec evening)

**Why Google.** It works no matter what happens with Brevo, has no hourly limit, takes one
tap, and everyone in the group already has a Google account. It was on the backlog
("magic-link and Google sign-in") and pulled forward.

**What was built** (commits `f376cd1`, `6819d7f`, `71af6ee`):

- **"Continue with Google"** on the sign-in screen. On the web, `signInWithOAuth` sends the
  browser to Google and back to `<origin>/huddle/`, where supabase-js picks up the session.
  On Android, Google opens in an in-app browser (`WebBrowser.openAuthSessionAsync`) and
  returns to `huddle://`; the app reads the tokens and calls `setSession`.
- The name step is pre-filled from the Google profile name.
- The email button was renamed **"Email me a sign-in link"**, since the built-in email has a
  link and no code.
- **Public `/privacy` page** (`src/app/privacy.tsx`), linked from sign-in. Google needs a
  privacy policy on the app's domain before an OAuth app can be published. It states what's
  collected (email, chosen name, Google name/email), that only group members can see group
  data, that it's stored in Mumbai, that only basic Google scopes are requested, and how to
  leave or delete.
- **Guard fix:** because `/privacy` is an unguarded route, Expo Router could have picked it as
  the fallback for a blocked deep link. Guarded screens now redirect explicitly to the current
  onboarding step (`redirectTo={home}`).

**Google Cloud setup** (project `huddle-518217`, created by the owner):

1. Consent screen: app name Huddle, External audience, owner's email as support and contact.
   The owner accepted Google's API Services User Data Policy (only the account holder can).
2. OAuth client of type **Web application**: JavaScript origin `https://ashiii27.github.io`,
   redirect URI `https://jjvlckpylymleqbdfuvq.supabase.co/auth/v1/callback`.
3. Supabase: Google provider turned on with the Client ID filled in; the owner pasted the
   Client secret and saved (secrets are pasted only by the owner).
4. Branding: home page, privacy link, authorized domains `ashiii27.github.io` and
   `jjvlckpylymleqbdfuvq.supabase.co`; then **Publish app**. The owner completed these last
   steps themselves after the browser connection dropped.

**Decision: one Web OAuth client for both platforms.** Supabase hosts the OAuth exchange, so
Android doesn't need a separate Android client or SHA-1 fingerprint. Native Google Sign-In
(the system account picker) can be added later if the in-app browser feels clunky.

**Decision: publish rather than stay in "Testing".** In Testing only hand-listed test users
can sign in. Because only `openid`, `email` and `profile` are requested, publishing needs no
Google verification review.

**Result:** confirmed working on the live web demo by the owner at 23:15.

## Stage 7: Shared money and the first APK, PRs [5](https://github.com/Ashiii27/huddle/pull/5) to [8](https://github.com/Ashiii27/huddle/pull/8) (27 Dec)

- **Ending a membership is final.** Someone removed from a group could set `left_at` back to null on their
  own row and walk back in. Only active memberships can be updated now, and only to end them.
- **Expenses** ([ADR 0004](adr/0004-expense-ledger.md)): equal or custom splits in whole paise, balances as
  a view, and deletes that keep the record.
- **EAS and the first APK:** built in the cloud, installed from a link, and confirmed on a real phone.
- **Settling up** ([ADR 0005](adr/0005-settlements.md)): the fewest payments that clear everyone. UPI apps
  don't reliably report back, so paying and recording are separate steps, and either side can undo.

**Bug: no UPI ID could be saved.** The check on `profiles.upi_id` used a repeat count above Postgres's
limit, so every save failed. It went unnoticed until something used the column.

## Stage 8: The Hangout Planner, [PR 9](https://github.com/Ashiii27/huddle/pull/9) (27 Dec)

Offer up to 10 times and 10 places, everyone ticks what works, and one person confirms
([ADR 0006](adr/0006-hangout-plans.md)). "Nothing works for me" is stored as an answer, so it isn't
mistaken for silence.

## Stage 9: A new roadmap, and a lighter app, [PR 10](https://github.com/Ashiii27/huddle/pull/10) (28 Dec)

**The replan.** The owner wanted the best of the big social apps without their bulk. The
[roadmap](ROADMAP.md) takes one idea from each, sets rules to keep the app light, and leaves chat to
WhatsApp. Comments always belong to a plan, an expense or a photo.

**What was built:**

- Home answers "what's happening with my friends?". A plan can be answered there in two taps.
- An expense needs only what and how much. Who paid and the split are one tap away.
- Plans can be shared to WhatsApp, and the link survives signing in.
- Comments with replies, and nudges limited to once a day by the database
  ([ADR 0007](adr/0007-comments-and-nudges.md)).

**Problems found by running it in a browser, none of which the unit tests could see:**

1. *Sharing replaced Huddle with WhatsApp.* On the web, `Linking.openURL` navigates the current tab. The
   web now opens a new one.
2. *A shared link had no way back.* Opened directly, the plan was the only screen in the stack. Setting
   `(tabs)` as the anchor puts Home underneath.
3. *"None of these times work" was the biggest button on Home* before anything was ticked. It stays quiet
   until a time is picked.

**Checking live against local.** The first comparison of the two schemas reported a match because both
dumps had timed out and left empty files. The check was redone by querying the catalogs, which matched
except for Windows line endings in three functions from the first migration, pasted by hand on 19 Dec.

## Stage 10: The group's own place (started 28 Dec)

- The Group tab became **Hangout**. Members, invites and settings are one tap inside it.
- **Who's around:** set "I'm free", "Up for chai" or "Gaming" in one tap from Home, and join a friend's
  with "I'm in". Moods share the same single status ([ADR 0008](adr/0008-one-status-that-expires.md)).
- **Quick polls** ([ADR 0009](adr/0009-quick-polls.md)): one vote each, and they always close.
- **Spaces** ([ADR 0010](adr/0010-spaces.md)): topic boards with posts. Posts reuse the comments table, which was
  designed with that in mind.
- **Nicknames, titles and the banner** ([ADR 0011](adr/0011-group-personality.md)). While adding the motto we found
  owners could update every column of their group, including who created it, and narrowed that.
- **Reactions** ([ADR 0012](adr/0012-reactions.md)): one each, from six emoji.
- **Photos** ([ADR 0013](adr/0013-photos-that-disappear.md)): the first files, and the first Edge Function, because SQL can
  hide a file but not delete it.
- **The Memory Wall** ([ADR 0014](adr/0014-memory-wall.md)): keeping a photo sets its expiry to `infinity`, so no existing
  rule had to change.
- **The demo** ([ADR 0015](adr/0015-demo-in-memory.md)): a stand-in for the database client, so all the real screens work with
  no account.
- **Fixed: Home stuck on "Loading…" after creating or joining a group.** It waited for a focus event it had already missed.
  Building the demo exposed it.
- **Money history.** No database change: expenses and payments already kept who added and removed them, and when.
- **Profile pictures** ([ADR 0016](adr/0016-files-follow-rows.md)), next to comments, statuses and members. The clean-up function
  now covers every bucket.
- **Receipts:** a photo of the bill on an expense, using the same rule for files.

## Lessons learned

- **Run the app, not only its tests.** Every problem in stage 9 passed lint, types and unit tests.
- **A comparison must prove it compared something.** Check that both sides have content before trusting
  "no differences".

- **Always pass explicit redirect URLs** to Supabase Auth when the app is served from a
  sub-path. The `Referer` fallback silently drops the path.
- **Hosted caches hide fixes.** After a Pages deploy, hard-refresh before testing.
- **New email providers need lead time.** Account activation and compliance reviews can take a
  day or more; keep a sender that works (Supabase built-in) and a second sign-in method
  (Google) so nobody is locked out meanwhile.
- **Turning custom SMTP off in Supabase resets templates.** Write down template changes (they
  are in [SETUP.md §8.3](SETUP.md#83-plug-it-into-supabase)) so they can be re-applied.
- **RLS tests pay for themselves.** Both scaffold bugs (group creation and self-promotion)
  were caught by pgTAP before any real data existed.
- **Keep secrets in the owner's hands.** Every password, SMTP key and client secret was
  generated and pasted by the owner; none was ever copied into chat, code or docs.
