# ADR 0017: The design is chits on a desk

- Status: accepted
- Date: 2026-12-28

## Context

Huddle still wore the Expo template: black, white, greys and one blue. Every section was the same grey card, so a plan that
needed an answer looked as important as a week-old expense. White text on the group's colour was too faint to pass WCAG AA on
five of our six colours. We mocked up three directions, and the owner picked this one.

## Decision

Plans, debts, polls and photos are slips of paper passed between friends, lying on a desk and printed in the group's ink.

- **Paper has meaning.** White is a plan or anything plain, pink is money owed, yellow is a question, green is someone to
  join. Words always say it too, so nobody has to see the colour.
- **Only things you can act on are paper.** Lists and history are written straight on the desk, so they stay quiet.
- **What needs you is one pile at the top of Home.** The most urgent slip is on top and can be dealt with there.
- **The group's colour is for solid areas**: the band on the top slip, the main button, ticked boxes, the current tab, a
  plan's date. Text on them is dark or white, whichever reads better (`spot` and `onSpot`). Titles and other text are plain,
  because orange dark enough to read is brown. Thin marks such as the tear line use a darker or lighter version (`ink`).
  `ink.ts` works these out for any colour, so members can pick what they like.
- **Two typefaces.** Shrikhand for names and headings, Mukta for everything else and every rupee. Mukta has ₹ and figures of
  equal width. Shrikhand is never used for amounts.
- **Our own icon fonts**, trimmed from Material Symbols. `expo-symbols` would download 440 KB for each weight in a browser,
  and icons would appear after the page. Ours are 21 KB together and load with the text fonts. Emoji stay only where people
  express themselves.
- **Motion shows what happened.** 130 ms for feedback, 300 ms for something moving. An answered slip leaves to the side and
  the next one comes up. Everything stands still for people who ask their phone for less motion.

## Consequences

- Changing the group's colour changes the whole app, so every new screen has to take colours from `useTheme`.
- A new icon has to be added to the fonts first. [assets/fonts](../../assets/fonts/README.md) says how.
- Fonts add about 300 KB to the first visit on the web. Later visits have them already.
- Text in Hindi and other scripts uses the phone's own font.
- The app icon and splash screen still have the template's blue until the next APK.
