# 5. The app's skeleton

## A file is a screen

Expo Router turns `src/app/plan.tsx` into the address `/plan`. Folders in brackets, like `(tabs)`, group screens
without appearing in the address. A `_layout.tsx` says how the screens in its folder are arranged.

## Guards: the onboarding chain

[`src/app/_layout.tsx`](../../src/app/_layout.tsx) is the root. The heart of it is one line:

<!-- from: src/app/_layout.tsx -->
```tsx
  const home = !session ? 'sign-in' : !profile ? 'setup' : !group ? 'welcome' : '(tabs)';
```

Read it as a queue of questions. Signed in? Named? In a group? You land on the first screen whose answer is
"not yet".

Each screen sits inside a `Stack.Protected` with a `guard`. If the guard is false, **the screen doesn't exist**,
so nobody can type an address to skip a step. These guards are for convenience, though. The database is what
protects data.

**The functions in this file:**

- **`RootLayout`** wraps everything in the session and the group's colours (**`GroupInk`**, explained in
  [chapter 23](23-design.md)).
- **`RootNavigator`** loads the fonts and picks the screens, as above.
- **`usePendingInvite`** handles a friend who opens an invite *before* having an account. It saves the code, and
  reopens it once they're ready.
- **`usePendingPlan`** does the same for a shared plan link, but waits until they're in a group.
- **`useSignInLink`** starts the session when an email link opens the Android app.

The saving is done by [`pending-link.ts`](../../src/lib/pending-link.ts): **`savePending`** and
**`takePending`**. "Take" means read *and delete*, so an old link can't reopen itself next week.

And this line:

<!-- from: src/app/_layout.tsx -->
```tsx
export const unstable_settings = { anchor: '(tabs)' };
```

Without it, opening a shared link gave you that one screen with no way out. The *anchor* puts Home underneath,
so Back works.

## The tab bar

There are two files, and the system picks one by its ending.
[`app-tabs.tsx`](../../src/components/app-tabs.tsx) uses Android's real tab bar.
[`app-tabs.web.tsx`](../../src/components/app-tabs.web.tsx) draws one for browsers, with **`CustomTabList`** for the
bar and **`TabButton`** for each tab: at the bottom on a phone, within reach of your thumb, and folder tabs along the top
when there's more room. Both export `AppTabs`, so the rest of the app doesn't care.

## Shared building blocks

**[`screen.tsx`](../../src/components/screen.tsx)**
- **`Screen`** is the frame every page uses: safe area, scrolling, title, a sensible width on big monitors, and
  moving out of the keyboard's way. **`useKeyboardOverlap`** in [`use-keyboard-overlap.ts`](../../src/hooks/use-keyboard-overlap.ts)
  measures how much the keyboard covers. The guides say Android draws it on top of the app, so we used to add its whole height
  as space. On the first real phone we tried, the page had already shrunk, and the bottom margin grew by the keyboard's height as
  well. The form was squeezed to a thin line. **Measure what's there instead of assuming**, and try it on a real phone.
- **`Card`** is a piece of paper, and **`Section`** is a heading straight on the desk. [Chapter 23](23-design.md) says when
  to use which, and explains the rest of this file.

**[`form.tsx`](../../src/components/form.tsx)**
- **`TextField`** is a labelled input. The label is also read aloud by screen readers.
- **`Button`** has three looks, plus `busy`, which shows a spinner *and* blocks a second tap. **`IconButton`** is a button
  that's only an icon, so it insists on a label for screen readers.
- **`Choice`** is something you can pick. `role` says whether it's one of many (`radio`) or any number
  (`checkbox`), and **`Mark`** draws the circle or box to match.
- **`ErrorText`** shows nothing when there's no error, so callers don't need an `if`.

**[`themed-text.tsx`](../../src/components/themed-text.tsx)** and
**[`themed-view.tsx`](../../src/components/themed-view.tsx)** are `Text` and `View` that know about dark mode. They get
their colours from **`useTheme`**, which reads [`theme.ts`](../../src/constants/theme.ts). Spacing comes from there
too, so gaps are 4, 8, 16 or 24 and never "about 13".

Why bother? Because one day you'll redesign the app. We did, in [chapter 23](23-design.md), and most screens followed from
these few files.

## Loading data: one hook

Nearly every screen needs the same thing: load something for this group, show an error if it fails, and refresh
when you come back. [`use-group-data.ts`](../../src/hooks/use-group-data.ts) does it once:

<!-- from: src/hooks/use-group-data.ts -->
```ts
export function useGroupData<T>(groupId: string | undefined, load: (groupId: string) => Promise<T>) {
  // Not useFocusEffect: it waits for an event that has already passed when a guard swaps the
  // sign-in page for Home, which left new members looking at "Loading…".
  const inView = useIsFocused();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
```

- **`<T>`** means it works for any type of data. The caller's `load` function decides which.
- **`useIsFocused`** says whether the screen is *in view*. The effect depends on it, so it runs on every visit, not only
  the first. Add an expense, go back to Money, and it's fresh.
- **`reload`** works by a small trick. It changes a number the effect depends on, so the effect runs again.

`useMoney`, `usePlans` and `useNudges` are one-line wrappers that name the loader.

**A bug we shipped here.** The first version used `useFocusEffect`, which waits for a "now in view" *event*. When someone
created a group, Home replaced the welcome screen and the event had already passed. New members saw "Loading…" until they
switched tabs. We only found it when building [the demo](19-demo.md), which starts the same way. **Prefer asking "what's
true now?" over waiting to be told.** And our tests had always *opened* the app signed in, so none of them walked through
the front door.

**The catch:** `load` has to be the same function each time. A new function on every render would mean loading
forever. Define it at the top of a file, or wrap it in `useCallback`.

## Exercise

Add a `subtitle` to the Hangout screen. Then find out, from `screen.tsx` alone, what happens if you leave it out.
