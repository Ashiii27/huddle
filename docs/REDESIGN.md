# Redesign: where it stands

Updated on 29 December 2026. **Now: Money and settling up.** The phone version is built and tried on an Android phone, waiting for the owner's opinion.
**Phone first:** wide screens and browser checks wait for one pass over the web at the end.

The work is on the branch `redesign/chits`. It isn't merged, so the live site still has the old design. Merging to `main` deploys
it.

## The goal

Redesign every screen to the standard of a senior product design team, keeping every feature and all behaviour. Huddle is a private
home for one close friend group, used in short bursts, one-handed, mostly on Android phones. It should feel warm and personal.
Money screens should feel calm and exact.

## The direction: Chits

Plans, debts, polls and photos are slips of paper on a desk. The reasons are in [ADR 0017](adr/0017-chits.md), and how it's built is in
[guide chapter 23](guide/23-design.md). In short:

- **Only things you can act on are paper.** Lists sit straight on the desk.
- **Paper colour says what it is:** white for plans, pink for money owed, yellow for a question, green for someone to join.
- **The group's own colour fills solid areas only:** the top slip's band, the main button, ticked boxes. Words stay plain.
- **Shrikhand is for titles.** Everything else is Mukta, amounts included.

## Done

1. Three directions mocked up, and Chits chosen.
2. The shared pieces: colours, fonts, icons, spacing, motion, buttons, fields, avatars and both tab bars.
3. Home: one pile of what needs you, then who's around, the next plan, today's photos and what happened lately.

## Left, in this order

1. **Money and settling up** (phone version built and tried on a phone)
   - A pink bill, "You pay Captain", with the amount very large. A tear line, then pay with a UPI app, then record it.
   - Payments between other people, shown face to face.
   - Everyone's balance as a table: friend, is owed, owes. Never colour alone.
   - Expenses as ruled rows.
   - Signature moment: a "Settled" stamp lands on the bill.
2. **Plans, a plan, and making one:** which time is winning and who hasn't answered, at a glance. Signature moment: an "It's on"
   stamp when a plan is confirmed.
3. **Hangout:** people and faces lead, not forms.
4. **Photos and the Memory Wall:** photos lead and the interface recedes.
5. **Sign-in, setup, welcome and join:** a friend opening an invite feels welcomed by this group.
6. **Everything else.**
7. **The web:** Money in two columns on a computer, then every screen in a browser. After that, a new APK.

Known leftovers to fix along the way:

- Unfinished screens still show "›", "⌃" and "Loading…". Use `RowLink`, `Icon` and `Loading`.
- The back arrow on inner pages is 30px in a browser. It has to be at least 44px.
- The app icon and splash screen are still the template's blue.
- Home and Money have been tried on one Android 16 phone with Expo Go. Plans, Hangout, photos, TalkBack and large text haven't. Neither has
  the keyboard fix in an installed APK, where Android may treat the keyboard differently.

## Rules

- Don't change `supabase/`, sign-in, or the money, privacy and expiry logic.
- No native modules, and no new dependency without asking the owner. No APK until every screen is done.
- Motion shows feedback, continuity or a change of state: 100 to 200ms for small things, 200 to 400ms for transitions. It can be
  interrupted, and it respects reduced motion. Everything except the two stamps stays quiet.
- Avoid purple or blue gradients, glows, glass, everything in cards, pills everywhere and fade-ins on every section.
- Emoji only where people express themselves: moods, reactions and the group's badge.
- Keep roles and labels, 44px touch targets, visible keyboard focus and WCAG AA contrast.
- Design the loading, empty, error, busy, disabled and long-content states, and groups of 2 and of 12.
- Update `docs/guide` in the same change.

## Before calling a screen done

Run lint, the type check and the tests. Open the demo on a phone in light and dark, using Expo Go. For the web pass, open
`/sign-in?demo=1` at 375, 768 and 1280px. Fix the five weakest things
and look again. Say plainly what couldn't be checked.

Check only the screen being changed while working, then run everything once at the end, one heavy job at a time.
