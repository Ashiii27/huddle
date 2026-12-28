# 8. Settling up

## Who should pay whom?

Asha owes Dev ₹100, and Dev owes Ravi ₹100. Two payments? No, one: Asha pays Ravi. **`simplifyDebts`** in
[`money.ts`](../../src/lib/money.ts) finds the short way:

<!-- from: src/lib/money.ts -->
```ts
  while (creditors.length > 0 && debtors.length > 0) {
    creditors.sort((a, b) => b.netPaise - a.netPaise || byUserId(a, b));
    debtors.sort((a, b) => a.netPaise - b.netPaise || byUserId(a, b));
    const creditor = creditors[0];
    const debtor = debtors[0];
    const amount = Math.min(creditor.netPaise, -debtor.netPaise);

    payments.push({ from: debtor.userId, to: creditor.userId, amountPaise: amount });
    creditor.netPaise -= amount;
    debtor.netPaise += amount;
    if (creditor.netPaise === 0) creditors.shift();
    if (debtor.netPaise === 0) debtors.shift();
  }
  return payments;
```

Each time round, the person who owes the most pays the person who's owed the most, as much as possible. One of
them reaches zero and drops out. With *n* people that's at most *n − 1* payments.

It's a **greedy** algorithm: it takes the best-looking step each time. It doesn't always find the perfect answer,
but it's short, quick and nearly always the same.

**`byUserId`** breaks ties. Without it, two friends' phones could list the same people in a different order and
suggest different payments, and both would pay.

## Paying

**`buildUpiLink`** makes a `upi://pay` link that opens GPay or PhonePe with the amount filled in. Two details:

- Spaces are written `%20`, because some apps show a `+` as a plus sign.
- **`isUpiId`** checks the ID first, so a typo never reaches a payment app.

Here's the awkward part. The payment app **doesn't tell us whether the money moved.** So paying and recording are
separate steps, and we trust friends to be honest. What keeps it fair is that everything is visible and either side
can undo it. See [ADR 0005](../adr/0005-settlements.md).

## The database side

[`20261227000000_settlements.sql`](../../supabase/migrations/20261227000000_settlements.sql)

**`create_settlement`** has a subtle job: stopping the same debt being cleared twice. If both people tap "record" at
once, each might read "₹100 owed" before the other has saved.

<!-- from: supabase/migrations/20261227000000_settlements.sql -->
```sql
  perform 1 from public.groups g where g.id = gid for no key update;
```

That lock makes settlements in one group take turns. The second one waits, reads the *new* balance, sees nothing is
owed, and is refused. The bug it prevents is called a **race condition**, and you'll never catch one by clicking
around, because you're only one person.

**`undo_settlement`** marks it as undone, and either person can do it.

`group_balances` is redefined to count payments too.

## A bug that hid

The rule for `upi_id` contained `{2,256}`. Postgres allows at most 255, but only complains when it *runs* the
pattern. So the migration succeeded, and every attempt to save a UPI ID failed. Nobody noticed until a feature used
it.

**Lesson:** a constraint you've never tested is a guess.
[`20261227010000`](../../supabase/migrations/20261227010000_fix_upi_id_check.sql) fixes it, in a *new* file, because
applied migrations are never edited.

## The app's side

[`settle-up.tsx`](../../src/components/settle-up.tsx):

- **`SettleUpCard`** lists the suggested payments, yours first.
- **`MyPayment`** is one you're part of. **`openUpiApp`** opens the payment app, and **`record`** saves it.
- **`PaymentsCard`** and **`PaymentRow`** show history, with **`undo`**.

[`settlements.ts`](../../src/lib/settlements.ts) has **`loadSettlements`**, **`createSettlement`** and
**`undoSettlement`**. [`upi-id-card.tsx`](../../src/components/upi-id-card.tsx) lets you save your own ID.

## Exercise

Three people: Asha +500, Dev −300, Ravi −200. Trace `simplifyDebts` on paper. How many payments?
