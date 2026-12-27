# ADR 0005: Payments are recorded by the people in them, and can be undone

- Status: accepted
- Date: 2026-12-27

## Context

Friends settle up over UPI or in cash, outside the app. A `upi://pay` link opens a UPI app with the
amount filled in, but it doesn't reliably report back whether the payment went through. Someone has
to tell Huddle that the money moved.

## Decision

Defined in `supabase/migrations/20261227000000_settlements.sql`:

- **A second ledger.** `settlements` records who paid whom, how much, and by UPI or cash.
  `group_balances` sums it together with expenses.
- **It counts straight away.** The payer taps "I paid" and both balances change. Waiting for the
  receiver to confirm would leave debts open whenever someone forgets.
- **Either side can record or undo.** The receiver can record money they got, which also covers
  someone who has left the group. If the money never arrived, they undo the payment. Nobody else in
  the group can do either.
- **Undoing is a flag.** `undo_settlement` sets `deleted_at` and `deleted_by`. The Money tab still
  shows the payment, crossed out, with who undid it.
- **No overpaying.** `create_settlement` refuses more than the payer owes or the receiver is owed,
  and handles one payment per group at a time. Tapping twice, or on two phones, can't clear a debt
  twice.
- **Suggestions aren't stored.** The app works out the fewest payments from the balances. Ties are
  broken by user id, so everyone sees the same ones.

## Consequences

- The app trusts friends to be honest about payments. The visible history is the safeguard.
- A suggested payment can be between two people who never shared an expense, because debts are
  simplified across the group.
- The app only offers the full suggested amount. The database already accepts part payments.
- Deleting an expense after it was settled can turn the balance around, so money is owed back.
