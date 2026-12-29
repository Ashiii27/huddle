# 7. Expenses

## Rule one: money is never a decimal

```js
0.1 + 0.2 // 0.30000000000000004
```

Computers can't store most decimals exactly. So Huddle stores **paise**, as whole numbers: ₹12.50 is `1250`. It
only becomes rupees at the last moment, on screen.

[`src/lib/money.ts`](../../src/lib/money.ts):

- **`formatInr`** turns `124050` into `₹1,240.50`, and drops `.00` when it's a round number.
- **`parseRupees`** goes the other way. It never does decimal maths. It reads the digits before and after the dot
  and puts them together:

<!-- from: src/lib/money.ts -->
```ts
  const match = /^(\d{1,10})?(?:\.(\d{0,2}))?$/.exec(input.replace(/[₹,\s]/g, ''));
  if (!match || (!match[1] && !match[2])) return null;
  return Number(match[1] ?? '0') * 100 + Number((match[2] ?? '').padEnd(2, '0'));
```

## Rule two: the parts must equal the whole

Split ₹100 three ways and you get 33.33 each, which makes 99.99. Who loses a paisa?

<!-- from: src/lib/money.ts -->
```ts
  const base = Math.floor(totalPaise / userIds.length);
  let remainder = totalPaise - base * userIds.length;
  const shares = new Map<string, number>();
  for (const id of userIds) {
    shares.set(id, base + (remainder > 0 ? 1 : 0));
    if (remainder > 0) remainder -= 1;
  }
  return shares;
```

Everyone gets the rounded-down share, and the leftover paise go one each to the first few people. Nobody is out
by more than one paisa, and the total is always exact.

**`equalShares`** in [`expenses.ts`](../../src/lib/expenses.ts) wraps it and drops anyone whose share is zero.

## The tables

[`20261226010000_expenses.sql`](../../supabase/migrations/20261226010000_expenses.sql) has two:

- **`expenses`**: what, how much, and who paid.
- **`expense_shares`**: who owes what part of it.

Look at how the shares are tied to their expense:

<!-- from: supabase/migrations/20261226010000_expenses.sql -->
```sql
  foreign key (expense_id, group_id) references public.expenses (id, group_id) on delete cascade
```

It's a **composite foreign key**. The share repeats `group_id` so its security rule is simple, and this line makes
it impossible for the copy to disagree with the original.

## The functions

- **`create_expense`** checks you're a member, checks the shares add up to the total, *locks the memberships* so
  nobody can leave halfway through, checks everyone is still in the group, then writes everything together.
- **`delete_expense`** sets `deleted_at`. The record stays, along with who deleted it, because money needs a trail.

## Balances are worked out, not stored

`group_balances` is a **view**: a saved question that looks like a table. Your balance is what you paid minus your
shares. We never store a running total, because a stored total can drift away from the truth and a calculated
one can't.

<!-- from: supabase/migrations/20261226010000_expenses.sql -->
```sql
create view public.group_balances with (security_invoker = true) as
```

That `security_invoker = true` is a trap worth remembering. By default a view runs with its *creator's* rights and
**skips row level security**. Leave it out, and everyone sees everyone's balances.

## The app's side

[`expenses.ts`](../../src/lib/expenses.ts), with **`loadPeople`** in [`people.ts`](../../src/lib/people.ts), which gets
everyone who is *or was* in the group, so old expenses still have names:

- **`loadGroupMoney`** loads people, balances, expenses and payments at the same time.
- **`loadExpense`** gets one expense, however old.
- **`toExpense`** translates a database row (`amount_paise`) into the app's shape (`amountPaise`).
- **`createExpense`** and **`deleteExpense`** call the database functions.

[`add-expense.tsx`](../../src/app/add-expense.tsx) works out `shares` and `problem` *while rendering*, from what you've
typed. They aren't in state. **If you can calculate something, don't store it**, or one day the two will disagree.
**`SharerRow`** is one friend in the split. You can tap anywhere on it, not only the little box.

[`expense.tsx`](../../src/app/expense.tsx) shows one expense, and **`remove`** deletes it after a second tap.
[`money.tsx`](../../src/app/(tabs)/money.tsx) is the tab, with **`ExpenseRow`** for each line.

## Exercise

Split 100 paise between 3 people by hand using `splitEqually`. Then read its test in
[`money.test.ts`](../../src/lib/__tests__/money.test.ts) and see if you were right.
