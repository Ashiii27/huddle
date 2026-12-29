# 20. Money history

## The question

"Didn't we add the hotel already? Who removed it?" With money, *who changed what* matters as much as the total.

The obvious answer is a new table, and a line written to it on every change. Before building that, ask: **do we already
know this?**

## We already know

In [chapter 7](07-expenses.md) we decided that deleting an expense only marks it, with who and when. In
[chapter 8](08-settling-up.md) undoing a payment works the same way. So each row already tells its own story:

| Column | Says |
|---|---|
| `created_by`, `created_at` | who added it, and when |
| `deleted_by`, `deleted_at` | who took it back, and when |

No new table, no migration, nothing to keep in step. And the history goes back to the very first expense, which a table
added today could never do. **Data you keep honestly answers questions you haven't thought of yet.**

It also can't be tampered with. The app can't write to these tables directly, only through functions that fill in the names
and times themselves.

## The catch: "the newest 40"

One expense can be *two* changes: added in March, deleted today. If we load the 40 newest expenses and look inside, March's
isn't there, and today's deletion is missing.

So **`loadMoneyHistory`** in [`money-history.ts`](../../src/lib/money-history.ts) asks four questions, each in its own order:

<!-- from: src/lib/money-history.ts -->
```ts
  const latest = (table: 'expenses' | 'settlements', columns: string, time: 'created_at' | 'deleted_at') =>
    supabase
      .from(table)
      .select(columns)
      .eq('group_id', groupId)
      .not(time, 'is', null)
      .order(time, { ascending: false })
      .limit(limit + 1);
```

Then it mixes them, sorts by time and keeps the first 40. Is that right? Anything in the overall top 40 has fewer than 40
changes newer than it, so it's also in the top 40 of its own list. Nothing can be missed.

The `+ 1` is a small trick: ask for one more than you'll show, and if it arrives, there are older ones to load.

- **`expenseChange`** and **`paymentChange`** turn a database row into a change.
- **`changeText`** writes the sentence. Only "You" at the start gets a capital letter.

[`money-history.tsx`](../../src/app/money-history.tsx) is **`MoneyHistoryScreen`**, and **`ChangeRow`** is one line of it,
crossed out if something was taken back. The rows are a `Ledger`, the same as on the Money tab.

## Testing "never skips anything"

[`money-history.test.ts`](../../src/lib/__tests__/money-history.test.ts) runs on the demo from the last chapter. It loads
everything once, then loads *every possible page size*, and checks that each is the beginning of the whole list. That one
loop covers the off-by-one mistakes that paging code is famous for.

## Exercise

The names here are today's nicknames. Someone renamed "Captain" last week will be "Captain" in March too. Is that right for
a money record? Argue both sides, then look at `realName`.
