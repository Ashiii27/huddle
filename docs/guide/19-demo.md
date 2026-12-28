# 19. The demo

## The problem

Huddle is private, so a visitor sees a sign-in page and leaves. They should be able to try it. But opening the real system
to strangers, even a little, is a big price for a demo.

## Find the one place everything goes through

Every read and write in the app goes through one object, `supabase`. That was tidy when we set it up in
[chapter 2](02-project-setup.md). Now it's worth much more: replace that object, and *every screen* works on made-up data
without changing a line.

<!-- from: src/lib/supabase.ts -->
```ts
export const supabase = new Proxy(client, {
  get(target, key) {
    if (demo && key in demo) return demo[key as keyof typeof demo];
    const value = Reflect.get(target, key, target);
    return typeof value === 'function' ? value.bind(target) : value;
  },
});
```

A **Proxy** stands in front of another object and answers for it. When someone asks for `supabase.from`, ours checks
whether a demo is running, and picks who answers. **`setDemo`** switches it. The screens never know.

This is the whole argument for keeping outside services behind one door. You rarely need it. When you do, it's the
difference between an afternoon and a rewrite.

## A tiny database

[`demo.ts`](../../src/lib/demo.ts) answers like Supabase, but from lists in memory:

- **`createDemoClient`** makes a fresh one. Leave and come back, and it all starts over.
- `Query` copies the few query steps we use: `eq`, `gt`, `order`, `limit`. Each remembers a condition, and nothing happens
  until you `await` it. The real one works the same way.
- **`withRelated`** adds what a query fetches alongside, such as a post's reactions. It ignores *which* columns you asked
  for and sends everything. The real database is careful so that others can't see things; here there are no others.
- **`balances`** does the job of the `group_balances` view.
- **`actions`** has one entry for each database function.

[`demo-data.ts`](../../src/lib/demo-data.ts) has the group. **`demoTables`** counts every time from *now*, because a demo
where everything happened last year looks dead. **`picture`** draws the photos, so nobody's face is used.

## Starting and leaving

[`session.tsx`](../../src/lib/session.tsx) gained two functions, `startDemo` and `signOut`:

<!-- from: src/lib/session.tsx -->
```tsx
  const startDemo = useCallback(async () => {
    setDemo(createDemoClient());
    // Loaded before the session is set, so the name and group screens don't flash past.
    setData(await loadUserData(DEMO_USER));
    setSession(DEMO_SESSION);
  }, []);
```

The order matters. If the session came first, the app would see "signed in, but no name" for a moment and flash the name
screen.

**`DemoBar`** in [`demo-bar.tsx`](../../src/components/demo-bar.tsx) is always visible, saying it's made up and nothing is
saved. **Never let a pretend thing pass for a real one.** `DemoButton` on the sign-in page starts it, and so does the
link `/sign-in?demo=1`.

## Tests that come free

[`demo.test.ts`](../../src/lib/__tests__/demo.test.ts) runs the app's *real* loaders against the demo. So it checks the demo,
and also code that had no unit test before, because it needed a database.

What if someone adds a database function next month and forgets the demo? `guide.test.js` collects every
`supabase.rpc('…')` in the app and fails if the demo doesn't have it. **If a rule depends on people remembering, write a
test instead.**

## Exercise

Make a demo friend answer back: when you comment, Dev replies two seconds later. Where would you add it, and how does the
screen find out?
