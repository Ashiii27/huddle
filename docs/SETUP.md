# Setup guide

This guide takes Huddle from an empty machine to a working copy of everything that runs today:
the Expo app, the Supabase backend, the GitHub Pages web demo, email sign-in and Google sign-in.
It is written so that someone new to the project (or a future you) can rebuild the whole stack
from scratch on free tiers.

For the values the live services are configured with right now, see
[CONFIGURATION.md](CONFIGURATION.md). For why things are set up this way, see
[BUILD_LOG.md](BUILD_LOG.md) and the [ADRs](adr/).

> No secrets appear anywhere in this repo. Where a step involves a password, key or client
> secret, it says where to get it and where to paste it, never the value.

## Contents

1. [What you need](#1-what-you-need)
2. [Run the app locally](#2-run-the-app-locally)
3. [Create the Supabase project](#3-create-the-supabase-project)
4. [Apply the database migrations](#4-apply-the-database-migrations)
5. [Configure Supabase Auth URLs](#5-configure-supabase-auth-urls)
6. [Connect GitHub (variables and Pages)](#6-connect-github-variables-and-pages)
7. [Set up Google sign-in](#7-set-up-google-sign-in)
8. [Set up custom SMTP (optional, recommended)](#8-set-up-custom-smtp-optional-recommended)
9. [Run the checks](#9-run-the-checks)
10. [Verify everything end to end](#10-verify-everything-end-to-end)
11. [Troubleshooting](#11-troubleshooting)
12. [Build the Android APK](#12-build-the-android-apk)

## 1. What you need

| Tool or account | Why | Cost |
| --- | --- | --- |
| Node 22 and npm | Runs Expo, lint, typecheck and Jest | Free |
| Git and a GitHub account | Code, CI, and GitHub Pages for the web demo | Free (Pages needs a public repo on the free plan) |
| Supabase account | Auth, Postgres with RLS, later Realtime and Storage | Free plan (2 active projects per org) |
| Google account with Google Cloud Console access | "Continue with Google" | Free |
| Docker and the [Supabase CLI](https://supabase.com/docs/guides/local-development) | Only for running the database tests locally | Free |
| Android phone or emulator, Expo Go | Trying the app on Android during development | Free |
| Expo account | Building the Android APK in the cloud | Free plan |
| An SMTP provider (Brevo, Gmail, ...) | Optional: more than ~2 sign-in emails an hour, and codes in the email | Free tiers |

## 2. Run the app locally

```bash
git clone https://github.com/Ashiii27/huddle.git
cd huddle
npm install
cp .env.example .env
```

Fill in `.env` with two public values from the Supabase dashboard
(**Project Settings → API Keys** and **Project Settings → Data API**):

```bash
EXPO_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<anon / publishable key>
```

Only these `EXPO_PUBLIC_*` values may ever be in `.env`. They are compiled into the app and are
safe to ship because Row Level Security guards every table. The service role key must never be
put here. `.env` is git-ignored.

Then:

```bash
npm run web       # opens the web build in a browser (http://localhost:8081/huddle)
npm run android   # Android emulator or a phone with Expo Go
```

If `.env` is missing, the sign-in screen shows a "Backend not connected" card instead of
crashing.

> Expo Go note: Expo Go only contains Expo's bundled native modules. Everything used so far
> (`expo-secure-store`, `expo-web-browser`, `expo-linking`) is included. Once native modules
> such as widgets are added, you'll need a development build, which means adding
> `expo-dev-client` and a `development` profile to `eas.json`.

## 3. Create the Supabase project

1. Sign in at [supabase.com](https://supabase.com/dashboard) and open (or create) an
   organization.
2. **New project**:
   - **Name:** `huddle`
   - **Region:** South Asia (Mumbai), `ap-south-1`, closest to the users in India.
   - **Plan:** Free.
   - **Database password:** let Supabase generate it. Nothing in the app needs it. If you ever
     need it, reset it under **Project Settings → Database**.
3. Wait for the project to finish provisioning, then copy the **Project URL** and the **anon
   key** into `.env` (step 2) and into GitHub (step 6).

Free-plan limits to know about:

- An organization can have **2 active projects**. Pause or delete spare ones.
- A project **pauses after about a week without activity**. The `Supabase keep-alive` workflow
  (`.github/workflows/supabase-keepalive.yml`) makes one tiny read every day at 03:17 UTC to
  prevent that. It uses the same two GitHub variables as the web deploy.

## 4. Apply the database migrations

Migrations live in `supabase/migrations/` and must be applied **in filename order**:

| File | What it creates |
| --- | --- |
| `20261219000000_init_groups.sql` | `profiles`, `groups`, `memberships`, `invites`; the `is_member()` and `is_owner()` helpers; the owner-on-create trigger; RLS policies on every table; column-level grants |
| `20261219010000_invite_redemption.sql` | `invite_attempts` (rate limiting); `create_invite`, `preview_invite`, `redeem_invite` and their helpers; narrows the `invites` table API to `revoked_at` only |
| `20261226000000_membership_end_is_final.sql` | Tightens `memberships_update`, so an ended membership can't be reopened without an invite |
| `20261226010000_expenses.sql` | `expenses`, `expense_shares`, the `group_balances` view, `create_expense` and `delete_expense` |
| `20261227000000_settlements.sql` | `settlements`, `create_settlement` and `undo_settlement`; `group_balances` now counts payments |
| `20261227010000_fix_upi_id_check.sql` | Corrects the `profiles.upi_id` check, which refused every UPI ID |
| `20261227020000_plans.sql` | `plans`, `plan_options`, `plan_answers`, `plan_votes`; `create_plan`, `answer_plan`, `confirm_plan`, `cancel_plan` |
| `20261228000000_comments_and_nudges.sql` | `comments`, `nudges`; `add_comment`, `delete_comment`, `nudge_about_plan`, `nudge_to_pay` |
| `20261228010000_statuses.sql` | `statuses`, `status_joins`; `set_status`, `clear_status`, `join_status` |
| `20261228020000_polls.sql` | `polls`, `poll_options`, `poll_votes`; `create_poll`, `vote_poll`, `delete_poll` |
| `20261228030000_spaces.sql` | `spaces`, `posts`; `create_space`, `delete_space`, `add_post`, `delete_post`; comments on posts |
| `20261228040000_group_personality.sql` | Nicknames, titles and the group motto; `name_member`; owners can edit only how a group looks |
| `20261228050000_reactions.sql` | `reactions`; `react` |
| `20261228060000_photos.sql` | The private `photos` bucket and its rules; `photos`; `add_photo`, `delete_photo`; `take_dead_photos` for the clean-up function |
| `20261228070000_memory_wall.sql` | Kept photos and photos on plans; `keep_photo` |
| `20261228080000_profile_pictures.sql` | The private `avatars` bucket and its rules; `take_dead_files`, which `clean-photos` now uses |
| `20261228090000_receipts.sql` | The private `receipts` bucket and its rules; `expenses.receipt`; `set_receipt` |

Either way works:

- **CLI (recommended):** `supabase login`, `supabase link --project-ref <project-ref>`, then
  `supabase db push --remote --dry-run` to see what would run, and `supabase db push --remote` to
  apply it. Supabase records each migration, so only new ones run next time.
- **Dashboard:** open **SQL Editor → New query**, paste the first file, **Run**, then do the
  same with the others in order. Supabase doesn't record these, so before using the CLI later, mark
  them as applied with `supabase migration repair --remote --status applied <version>`.

Check that it worked: **Database → Functions** should list `create_invite`, `preview_invite`,
`redeem_invite` and the other functions in the table above, and
**Table Editor** should show RLS **enabled** on all 23 tables.

## 5. Configure Supabase Auth URLs

Open **Authentication → URL Configuration**.

| Setting | Value | Why |
| --- | --- | --- |
| **Site URL** | `https://<github-user>.github.io/huddle/` | The default place Supabase sends people after sign-in. Note the `/huddle/` path: the web app is served from a sub-path on GitHub Pages. |
| **Redirect URLs** | `https://<github-user>.github.io/huddle/**` | Lets the web app ask to come back to any page under `/huddle/`. |
| | `huddle://**` | Lets the sign-in link (and Google sign-in) return into the Android app, which registers the `huddle` URL scheme in `app.json`. |

For local development you can also add `http://localhost:8081/**`.

**Email provider** (**Authentication → Sign In / Providers → Email**) is on by default. Leave
"Confirm email" on.

> The app always passes `emailRedirectTo` / `redirectTo` explicitly. If it didn't, Supabase
> would fall back to the browser's `Referer`, which is just the bare origin
> (`https://<github-user>.github.io/`), and the link would land on a GitHub Pages 404. That was
> a real bug; see [BUILD_LOG.md](BUILD_LOG.md#issue-2-sign-in-link-opened-a-github-pages-404).

## 6. Connect GitHub (variables and Pages)

### Repository variables

In the repo, open **Settings → Secrets and variables → Actions → Variables** and add:

| Variable | Value |
| --- | --- |
| `EXPO_PUBLIC_SUPABASE_URL` | The Project URL |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | The anon key |

These are **variables**, not secrets, on purpose: they are public by design and end up in the
web bundle anyway. They are used by:

- `deploy-web.yml`, which bakes them into the static web export.
- `supabase-keepalive.yml`, which pings the REST API daily.

### GitHub Pages

Open **Settings → Pages** and set **Source** to **GitHub Actions**. The repo must be public for
Pages on the free plan.

Every push to `main` then runs **Deploy web demo**, which:

1. runs `npm ci` and `npm run build:web` (`expo export --platform web`), with
   `experiments.baseUrl = "/huddle"` from `app.json` so assets resolve under the sub-path;
2. copies `+not-found.html` to `404.html` and adds `.nojekyll`;
3. uploads `dist/` and deploys it to Pages.

The demo is then live at `https://<github-user>.github.io/huddle/`. You can re-run it by hand
from the **Actions** tab (it has `workflow_dispatch`).

## 7. Set up Google sign-in

Google sign-in goes through Supabase: Google redirects to Supabase's callback, and Supabase
redirects back to the app. The app never sees the client secret.

### 7.1 Google Cloud project and consent screen

1. Go to [console.cloud.google.com](https://console.cloud.google.com) and create a project
   (for example `Huddle`).
2. Open **Google Auth Platform** (formerly **APIs & Services → OAuth consent screen**) and
   click **Get started**:
   - **App name:** Huddle
   - **User support email:** your email
   - **Audience:** External
   - **Contact information:** your email
   - Agree to the Google API Services: User Data Policy (only the account owner can tick
     this), then **Create**.
3. **Branding:**
   - **Application home page:** `https://<github-user>.github.io/huddle/`
   - **Application privacy policy link:** `https://<github-user>.github.io/huddle/privacy`
     (this page is part of the app, `src/app/privacy.tsx`, and must be live first)
   - **Authorized domains:** `<github-user>.github.io` and `<project-ref>.supabase.co`
   - **Save**.
4. **Data access:** keep only the default, non-sensitive scopes: `openid`, `.../auth/userinfo.email`,
   `.../auth/userinfo.profile`. These don't need Google's verification review.
5. **Audience → Publish app.** Until it's published (status "In production"), only test users
   you list by hand can sign in.

### 7.2 OAuth client

1. **Clients → Create client** (or **Credentials → Create credentials → OAuth client ID**).
2. **Application type:** Web application. Name it, for example, `Huddle Supabase`.
3. **Authorized JavaScript origins:** `https://<github-user>.github.io`
4. **Authorized redirect URIs:** `https://<project-ref>.supabase.co/auth/v1/callback`
5. **Create**. Copy the **Client ID** and the **Client secret**. Google shows the secret only
   once in that dialog, so copy it before closing.

A single Web client is enough for both web and Android, because on Android the app opens the
same Supabase-hosted flow in an in-app browser (`expo-web-browser`) and gets the result back via
`huddle://`.

### 7.3 Turn it on in Supabase

Open **Authentication → Sign In / Providers → Google**:

- **Enable Sign in with Google:** on
- **Client IDs:** the Client ID
- **Client Secret (for OAuth):** the Client secret
- **Callback URL (for OAuth):** shown by Supabase; it must match the redirect URI from 7.2.
- **Save**.

## 8. Set up custom SMTP (optional, recommended)

Supabase's built-in email sender works out of the box but:

- sends only about **2 auth emails an hour** for the whole project, and
- doesn't let you edit the email templates, so the email has a sign-in **link** but no
  6-digit **code**.

A custom SMTP provider removes both limits. The app already supports codes: the "Check your
email" screen has a code box that calls `verifyOtp`.

### 8.1 Brevo (the first choice; currently paused, see CONFIGURATION.md)

1. Create a free Brevo account (300 emails a day). Add and verify a sender address. Verify
   your phone number when Brevo asks; it won't send otherwise.
2. **SMTP & API → SMTP → Generate a new SMTP key.** Copy the key and the SMTP login shown on
   that page.
3. **Security → Authorised IPs:** deactivate IP blocking for SMTP. Supabase sends from many
   servers and doesn't publish a fixed IP list, so an allowlist breaks without warning.
4. New Brevo accounts must be **activated for transactional sending** by Brevo, and may go
   through a compliance review. Sending fails with "SMTP account is not yet activated" or the
   account shows "Under review" until that's done. Request it from the Brevo dashboard or
   support.

### 8.2 Gmail (the fallback)

1. Turn on 2-Step Verification on the Google account.
2. Create an **App password** at [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords).
3. Use host `smtp.gmail.com`, port `587`, username = the Gmail address, password = the app
   password. Gmail allows roughly 500 messages a day.

### 8.3 Plug it into Supabase

Open **Authentication → Emails → SMTP Settings**, turn on **Enable custom SMTP**, and fill in:

| Field | Brevo | Gmail |
| --- | --- | --- |
| Sender email | your verified Brevo sender | your Gmail address |
| Sender name | Huddle | Huddle |
| Host | `smtp-relay.brevo.com` | `smtp.gmail.com` |
| Port | `587` | `587` |
| Username | the SMTP login from Brevo | your Gmail address |
| Password | the SMTP key | the app password |

Then:

1. **Authentication → Emails → Templates:** in both **Confirm signup** and **Magic link**, add
   the code next to the link, for example:
   ```html
   <p>Or enter this code in the app: <strong>{{ .Token }}</strong></p>
   ```
2. **Authentication → Rate Limits:** raise **emails sent per hour** (for example to 30) so a
   whole friend group can sign up in one evening.
3. Send yourself a test sign-in from the app.

> Switching custom SMTP **off** again resets the templates to the defaults and may clear the
> saved password. If you switch back, re-enter the key and re-add `{{ .Token }}`.

## 9. Run the checks

These are the same checks CI runs (`.github/workflows/ci.yml`) on every pull request and push
to `main`:

```bash
npm run lint
npm run typecheck
npm test                                  # Jest: money, invite-link and auth-link helpers
supabase db start && supabase test db     # pgTAP: RLS and invite tests (needs Docker)
```

Expected: lint and typecheck clean, all Jest suites pass, and every pgTAP check passes.

## 10. Verify everything end to end

1. Open the web demo and hard-refresh (Ctrl+Shift+R) so you're not on a cached build.
2. **Email:** enter an address, tap **Email me a sign-in link**, open the email on the same
   device and tap the link. You should land inside the app at `/huddle/`, on the "what should
   your friends call you" step.
3. **Google:** sign out, tap **Continue with Google**, pick an account. You should come back to
   the app signed in, with your Google name pre-filled.
4. **Group:** create a group (name, emoji, colour). Home shows its identity.
5. **Invite:** in the Hangout tab, open **Members, invites and settings** and tap **Create invite link**. Open it in a private window, sign
   in as someone else, check the preview (emoji, name, member count) and tap **Join**.
6. **Who's around:** on Home, tap **Up for chai**. The other account sees it and can tap **I'm in**.
7. **Plan and pay:** make a plan and answer it from the other account's Home. Add an expense, then nudge
   from the Money tab.
8. **Isolation:** the second account sees only that group. Revoke the link and confirm it no
   longer works.

## 11. Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| Sign-in link opens "There isn't a GitHub Pages site here" | The link points at `https://<user>.github.io/` instead of `/huddle/`. Either the browser was running an old build that didn't send `emailRedirectTo`, or `/huddle/**` is missing from Redirect URLs. | Hard-refresh, request a new email (old links keep their old target), check step 5. |
| "Too many emails were sent just now" | The built-in sender's ~2 emails an hour are used up. | Wait an hour, use Google sign-in, or set up SMTP (step 8). |
| Email arrives with a link but no code | Built-in sender: templates can't be edited. | Expected until custom SMTP is on (step 8). |
| Brevo test email fails: "Unauthorized IP address" | Brevo's IP blocking for SMTP keys is on. | Step 8.1, point 3. |
| Brevo test email fails: "SMTP account is not yet activated" / account "Under review" | Brevo's manual review of new accounts. | Contact Brevo support, or use Gmail SMTP. |
| Google: "Access blocked: this app's request is invalid" / `redirect_uri_mismatch` | The redirect URI in the Google client doesn't exactly match Supabase's callback. | Step 7.2, point 4. |
| Google sign-in only works for some accounts | The consent screen is still in "Testing". | Step 7.1, point 5: publish the app. |
| Android: tapping the email link opens the browser, not the app | `huddle://**` missing from Redirect URLs, or the app isn't installed. | Step 5. |
| The web demo still shows old behaviour after a merge | GitHub Pages lets browsers cache pages for up to 10 minutes. | Wait for the deploy to finish, then hard-refresh. |
| Deploy web demo fails at the Pages step | Pages source isn't "GitHub Actions". | Step 6. |
| Supabase project paused | No activity for a week. | Restore it in the dashboard; make sure the keep-alive workflow has the two variables. |

## 12. Build the Android APK

EAS builds and signs the app on Expo's servers, so no Android Studio is needed. `eas.json` has
two profiles: `preview` makes an APK you can install directly, and `production` makes an app
bundle for the Play Store.

```bash
npx eas-cli@latest login
npx eas-cli@latest build --platform android --profile preview
```

The first build took about 20 minutes. When it finishes, open the link it prints on an Android
phone, allow installs from the browser, and install.

- **New version, new build.** Merging to `main` updates the web app only.
- **Signing key.** Expo created it on the first build and stores it. Installed apps only accept
  updates signed with the same key, so don't delete it.
- **Supabase values.** The build reads `EXPO_PUBLIC_SUPABASE_URL` and
  `EXPO_PUBLIC_SUPABASE_ANON_KEY` from the project's `preview` and `production` environments on
  Expo, not from `.env`.

Setting this up under a different Expo account: remove `owner` and `extra.eas.projectId` from
`app.json`, run `npx eas-cli@latest init`, then add both values for each environment:

```bash
npx eas-cli@latest env:set --name EXPO_PUBLIC_SUPABASE_URL --value <url> \
  --environment preview --environment production --visibility plaintext
```
