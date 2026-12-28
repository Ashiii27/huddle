# ADR 0015: The demo runs on the visitor's device

- Status: accepted
- Date: 2026-12-28

## Context

Huddle is private and invite-only, so someone curious, such as an interviewer, sees only a sign-in page. A demo has to show
the real app with no account, and without weakening what keeps real groups private.

Two ways to do it:

1. **On the server**: sign visitors in anonymously and fill a throwaway group for each. It uses the real database rules, but
   opens account creation to anyone, uses up the free plan, and needs cleaning up.
2. **On the device**: replace the database client with one that keeps sample rows in memory.

## Decision

The second. `src/lib/demo.ts` answers the same calls as Supabase, and `src/lib/demo-data.ts` holds the made-up group. Every
screen runs its real code and can't tell the difference.

- **Nothing reaches the server**, so the demo can't leak or damage anything.
- **Nothing is saved.** Reloading starts again, and a bar at the bottom always says so.
- **Pictures are drawn, not photographed**, so nobody's photo is used.
- **Inviting people needs a real account**, and the demo says so.

## Consequences

- Each new database function needs a few lines in the demo too. `guide.test.js` fails if one is missing.
- The demo repeats what the functions do, not their security rules. Those are tested in `supabase/tests/`.
- It adds a few kilobytes to the app for everyone.
