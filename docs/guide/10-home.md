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

**What needs me?** [`needs-me.ts`](../../src/lib/needs-me.ts) answers that, and nothing on the page matters more.
**`needsMe`** collects plans you haven't answered, what you owe, and polls you haven't voted on. Then it sorts them with one
rule, from **`isChased`**: if a friend nudged you about it, it goes on top.

<!-- from: src/lib/needs-me.ts -->
```ts
  return [...plans, ...owe, ...polls].sort((a, b) => Number(isChased(b)) - Number(isChased(a)));
```

Sorting in JavaScript keeps equal items in the order they came. So plans still come before money, and money before polls,
without a line of code to say it.

[`src/app/(tabs)/index.tsx`](../../src/app/(tabs)/index.tsx) draws the page:

- **`HomeScreen`** loads everything, asks `needsMe`, and turns each answer into a slip for the pile. The pile itself is in
  [chapter 23](23-design.md).
  It asks for eight things at once, but the pile waits for only four of them. If photos are slow, or fail, you can still answer
  a plan. **Wait for what you need, not for everything.**
- **`OweSlip`** is what you owe, when that's on top. **`listNames`** writes "Dev, Asha and Ravi". Plans need it too, so it's in
  [`people.ts`](../../src/lib/people.ts).
- **`AllClear`** is for when nothing needs you. In a new group with only you in it, it helps you invite someone instead.
- The next confirmed plan is a `PlanTicket`, from [chapter 9](09-plans.md). **`TodaysPhotos`** is the two newest photos.
- **`activityHref`** decides where tapping an item goes.

[`plan-slip.tsx`](../../src/components/plan-slip.tsx) has **`planSlip`**, a plan you can answer in place. One detail:

<!-- from: src/components/plan-slip.tsx -->
```tsx
      <Button title={buttonTitle} variant={noTimes ? 'secondary' : 'primary'} onPress={save} busy={busy} />
```

Before you tick anything, the button says "None of these times work". It used to be big and blue, and we only noticed
how easy it was to hit by *looking at a screenshot*. Now it's only an outline until you've picked something.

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

A friend nudged you to pay, and another nudged you about a plan. Which goes on top? Work it out from `needsMe`, then write a
test that proves it.
