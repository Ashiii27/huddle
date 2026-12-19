# ADR 0003: Passwordless email plus Google sign-in, with explicit redirects

- Status: accepted
- Date: 2026-12-19

## Context

Phase 1 planned email one-time codes only, with Google "later". Building and testing it
against the live Supabase project surfaced three constraints:

1. Supabase's built-in email sender doesn't allow editing templates, so its email carries a
   magic link but no 6-digit code, and it sends only about 2 auth emails an hour per project.
2. A free custom SMTP provider (Brevo) fixes both, but new accounts need manual activation and
   can be held in a compliance review for a day or more. The Huddle account is in that state.
3. The web app is served from a sub-path (`https://ashiii27.github.io/huddle/`). When the app
   didn't pass a redirect URL, Supabase fell back to the browser's `Referer`, which is only the
   origin, and the sign-in link landed on a GitHub Pages 404.

A friend group signing up on the same evening would hit the email limit immediately.

## Decision

- **Two passwordless methods, both ending in the same Supabase session:**
  - Email: magic link always; the 6-digit code field stays in the UI and starts working as
    soon as custom SMTP adds `{{ .Token }}` to the templates.
  - **Continue with Google** through Supabase's Google provider, using one OAuth client of
    type Web application. On Android the same hosted flow runs in an in-app browser
    (`expo-web-browser`) and returns via `huddle://`.
- **Always pass the redirect explicitly** (`emailRedirectTo` / `redirectTo`): on the web the
  app's own origin plus the `/huddle` base path, on Android `huddle://`. Both are listed in
  Supabase's Redirect URLs.
- **Android reads tokens from the return URL itself** (`src/lib/auth-links.ts`) and calls
  `setSession`, so the default magic-link email works on Android without editing templates.
- **Keep Supabase's built-in sender** until a custom SMTP provider is actually able to send.
  Gmail SMTP with an app password is the fallback if Brevo doesn't clear.
- **Publish the Google OAuth app** with only `openid`, `email` and `profile` scopes, which
  needs no Google verification review, and host the required privacy policy in the app at
  `/privacy`.

## Consequences

- Nobody is locked out by email limits or the email provider's review: Google sign-in has no
  hourly cap.
- No passwords anywhere. Google's client secret lives only in Supabase; the app holds only the
  public anon key.
- The privacy page is now a public route, so guarded screens redirect explicitly to the current
  onboarding step instead of relying on Expo Router's fallback.
- Two sign-in methods can create two accounts for one person if they use different emails.
  Acceptable for a friend group; account linking can come later.
- If Supabase's custom SMTP is ever turned off again, the templates reset and the code
  disappears from emails until re-added (documented in `docs/SETUP.md`).
