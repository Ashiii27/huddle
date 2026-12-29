# Redesign: where it stands

Updated on 29 December 2026. **Now: every screen is redesigned, for phones and for browsers.** Next is a check on a real phone.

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
4. Money and settling up: bills on pink paper, everyone's balance as a table, and the "Settled" stamp.
5. Plans: the ones waiting for you, tickets for what's on, who's holding up the rest, and the "It's on" stamp.
6. Hangout: everyone's faces first, then who's around, today's photos, questions and spaces.
7. Photos, the Memory Wall, spaces, posts and new polls. A photo's page opens with the photo.
8. Sign-in, setup, welcome and join. An invite is the group's own card, in its own colour.
9. The group's page, members, invites, UPI ID and privacy.
10. The web: Plans, Money, Hangout and the group's page in two columns on a computer, like Home. Every page was looked at in a browser at 375, 768
    and 1280px, in light and dark, and two made-up friends used it from sign-in to sign-out against a local backend.

## Left, in this order

1. **A check on a real phone:** everything after Money, in light and dark, with TalkBack and large text.
2. **Going live:** merging to `main` puts it on the website.

Known leftovers to fix along the way:

- The new app icon and splash screen only show up in the next APK.
- Home and Money have been tried on one Android 16 phone with Expo Go. Everything since was only drawn at that phone's size, from the real
  screens and fonts, because the phone wasn't connected. Every flow was then run through those same screens by four made-up people against
  a local copy of the backend, from signing up to leaving the group. TalkBack hasn't been tried. Neither has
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
