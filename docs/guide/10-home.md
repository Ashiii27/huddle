# 10. Home and sharing

## Making it light

The first Home had a card reading "Coming in Phase 2". Nobody needs that. The rebuild started from a question: *what
would I open this app to find out?* The answer was "what's happening with my friends?", and anything that didn't help
answer it went.

Three techniques did most of the work:

1. **Hide empty sections.** No next plan, no "Next plan" card.
2. **Do it here.** Answering a plan took four taps. Now the options are on Home, and it takes two.
3. **Guess the usual case.** Most expenses are paid by you and split equally, so
   [`add-expense.tsx`](../../src/app/add-expense.tsx) assumes that and folds the rest behind a button.

## The code

[`src/app/(tabs)/index.tsx`](../../src/app/(tabs)/index.tsx):

- **`HomeScreen`** loads money, plans, nudges and comments, then works out what to show.
- **`QuickAnswer`** is a plan you can answer in place.
- **`NudgedBy`** is the small "Dev nudged you" line, or nothing.
- **`activityHref`** decides where tapping an item goes.
- **`RowLink`** is a tappable row, 44 points tall because fingers are bigger than mouse pointers.

One detail in `QuickAnswer`:

<!-- from: src/app/(tabs)/index.tsx -->
```tsx
      <Button title={buttonTitle} variant={noTimes ? 'secondary' : 'primary'} onPress={save} busy={busy} color={group?.color} />
```

Before you tick anything, the button says "None of these times work". It used to be big and blue, and we only noticed
how easy it was to hit by *looking at a screenshot*. Now it stays grey until you've picked something.

## What friends did lately

[`activity.ts`](../../src/lib/activity.ts) has one function, **`recentActivity`**. It turns plans, expenses, payments and
comments into one kind of item, leaves out your own and anything over a week old, sorts by time, and keeps the first
few.

Mixing different things into one list always goes like that: *make them the same shape, then sort*.

## Sharing to WhatsApp

[`plan-share.ts`](../../src/lib/plan-share.ts):

- **`planUrl`** makes the link, and **`planIdFromUrl`** reads one. The second checks the id really looks like an id
  before anything uses it, since links come from outside.
- **`planMessage`** writes the text, depending on whether the plan is open, closed or confirmed.
- **`whatsAppUrl`** wraps it in a `wa.me` link. No WhatsApp API or permission is needed.

Then this, from the plan page:

<!-- from: src/app/plan.tsx -->
```tsx
      // On the web, openURL would replace Huddle in this tab.
      if (Platform.OS === 'web') window.open(url, '_blank', 'noopener');
      else await Linking.openURL(url);
```

`Linking.openURL` behaves differently on the web: it navigates the *current* tab, so sharing threw you out of Huddle.
Types, lint and unit tests all passed. Only running it in a real browser showed the problem.

## Exercise

Add "settled up" to the "All quiet" card's conditions, or explain why it's there already.
