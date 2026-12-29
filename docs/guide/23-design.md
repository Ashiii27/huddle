# 23. The design

## The problem with a page of cards

Huddle worked, but every section was a grey rounded box with a small bold title. An answer your friends were waiting for looked
exactly like an old expense. On a phone, the first thing that needed you was more than a screen down.

**If everything looks equally important, nothing does.** So the redesign started with one question for each thing on the page:
*can you act on it?*

## The idea

The group passes slips of paper around: plans, bills, questions, photos. They lie on a desk, printed in the group's ink.

- Things you can act on are **paper**. Things to glance at are **written on the desk**.
- The paper's colour says what it is: pink for money owed, yellow for a question, green for someone to join.
- Whatever needs you is a **pile** at the top of Home.

Having an idea settles arguments. "Should this list be in a card?" becomes "is it a slip somebody handed you?"
[ADR 0017](../adr/0017-chits.md) records the choice and what it costs.

## Names for decisions

[`theme.ts`](../../src/constants/theme.ts) holds every colour, font, gap and duration, each with a name. A screen says
`theme.pink` or `Spacing.two`, never `#F8D3DC` or `8`. **`themeFor`** puts together the colours for light or dark and one group.

**`family`** adds spare fonts for browsers, which otherwise might draw ☕ as a plain black shape.

## Readable, whatever colour they pick

Members choose the group's colour, so we can't check it by eye. [`ink.ts`](../../src/lib/ink.ts) does it with maths:

- **`luminance`** and **`contrast`** are the official WCAG formulas. Text needs 4.5 to 1.
- **`toLch`** describes a colour as lightness, strength and hue. **`toHex`** goes back.
- **`readableOn`** moves the lightness a step at a time until the contrast is enough, and leaves the hue alone.
- **`groupInks`** returns the four colours the app uses.

<!-- from: src/lib/ink.ts -->
```ts
  for (let at = l; at > 0 && at < 1; at += step) {
    const candidate = toHex({ l: at, c, h });
    if (surfaces.every((surface) => contrast(candidate, surface) >= ratio)) return candidate;
  }
```

Why not lower the brightness in RGB? Because colours drift: blue turns purple on the way down. OKLCH was designed so the hue stays put.

**A colour can pass and still look wrong.** Orange that's dark enough to read on white is brown, and our first Home had
brown headings, brown buttons and brown boxes to tick. The fix wasn't better maths. Words became plain, and the real orange went
on solid areas with dark text on top.

## Colours for everything inside

[`use-theme.tsx`](../../src/hooks/use-theme.tsx) uses React *context*: a value that everything inside a component can read without it
being passed down.

- **`InkProvider`** sets the group's colour. **`GroupInk`** wraps the whole app in one. The invite page has another, so a friend
  sees *that* group's colours before joining.
- **`useTheme`** reads the colours, and **`useSurface`** says which paper you're on. A quiet button is a tint on the desk and an
  outline on paper, and nobody using `Button` has to know.

## The pieces

[`screen.tsx`](../../src/components/screen.tsx):
- **`Card`** is a piece of paper. **`Section`** is a heading on the desk. **`Apart`** keeps deleting and leaving at the end of a page,
  away from your thumb.
- **`Tear`** is the dashed line where a slip tears off. **`Rule`** is a ruled line.
- **`Columns`** puts things side by side when **`useIsDesktop`** says there's room. On a phone they stack in the same order,
  so the first column should be the most important. Home, Plans, Money, Hangout and the group's page use it, with `wide` on their
  `Screen`. They all grow to the same width, so the title stays put when you switch tabs. Forms and single things, like one plan or one
  expense, stay in one column: long lines are hard to read. A heading starts a little lower than paper does, so `headings` says which
  columns begin with one, and their tops line up.

[`back-arrow.tsx`](../../src/components/back-arrow.tsx) is **`BackArrow`**, for browsers only. The router's own arrow is 30 pixels, and a thumb
needs 44. Phones draw their own, so `_layout.tsx` only sets it on the web.

[`pile.tsx`](../../src/components/pile.tsx):
- **`Pile`** shows the first slip whole and the rest as strips. Tap a strip to bring it up.
- **`Band`** is the solid stripe on top. It's the most of the group's colour anywhere on Home, so it's what you see first.
- **`Edge`** is a strip sticking out from underneath.

[`vote-row.tsx`](../../src/components/vote-row.tsx) has **`VoteRow`**: a choice, the faces that picked it, how many, and whether it's
winning. Plans and polls both use it. The words for that sit under the count, so the eye runs down one edge to find the winner. Look at its `accessibilityLabel`: a screen reader hears who voted, not only the number.
It says whether it's ticked with `aria-checked`, because browsers ignore React Native's older `accessibilityState`. We only noticed
when a test asked a ticked box if it was ticked.

[`row-link.tsx`](../../src/components/row-link.tsx) has **`RowLink`**, a row that opens a screen.
[`loading.tsx`](../../src/components/loading.tsx) has **`Loading`**: blank slips where the real ones will be, so the page doesn't jump.

[`print.tsx`](../../src/components/print.tsx) has **`Print`**, a photo from today lying on the desk, made of **`PrintPaper`** and
**`PrintText`**. The paper stays white in dark mode, so the words on it are always dark. It's the one place that ignores the theme.
On a photo's own page the print goes above the title, with `Screen`'s `lead`: the photo is why you came.

[`ledger.tsx`](../../src/components/ledger.tsx) has **`Ledger`**: ruled rows like a page in an account book, with **`DayMark`** for
the date in the margin. Expenses, payments and the money history all use it. A long list stops after a few rows with a button for
the rest, so on a phone you can still reach what comes after it.

## Icons are letters

**`Icon`** in [`icon.tsx`](../../src/components/icon.tsx) draws one letter of a font we trimmed to the icons in
[`icons.ts`](../../src/constants/icons.ts). It's sharp at any size, takes any colour, and is ready as soon as the text is.
It's hidden from screen readers, so **the words nearby have to carry the meaning**.

## Movement

When you answer a slip, it leaves to the side, as if you'd handed it over, and the next one comes up. That's the only movement on
Home. It tells you two things: it's sent, and there's more.

The two halves are made differently. Leaving uses Reanimated's `exiting`. Coming up is a plain style animation, because in a browser
`entering` left the slip floating over the page once it finished. **Test what's there after a movement, not only during it.**

Money has the first of two showy moments. When you settle a bill, **`Stamp`** in [`stamp.tsx`](../../src/components/stamp.tsx) drops
"Settled" on it: big and faint, then a little too small, then right. That's the thud. It takes 300 ms, and it only works because
nothing else in Money moves. Screen readers skip the stamp, so the sentence under it says the same thing.

Plans have the other one: "It's on", when somebody confirms. `still` skips the landing for a plan that was confirmed earlier.
A stamp that lands every time you open the page would be decoration.

Some people feel ill when screens move, and phones have a setting for that.
[`use-motion.ts`](../../src/hooks/use-motion.ts) has **`useMotion`**, which returns zero for every duration when it's on.

## Exercise

Pick a very pale yellow as your group's colour and look at Home in light and dark. Then find the line in `groupInks` that stops the
main button from disappearing on white paper.
