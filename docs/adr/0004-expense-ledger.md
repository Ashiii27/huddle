# ADR 0004: Expenses are an append-only ledger, and balances are a view over it

- Status: accepted
- Date: 2026-12-26

## Context

Shared money has to be exact, explainable and private to the group. Once real friends have real
debts in the app, changing how amounts are stored or how balances are derived means migrating
data people care about.

## Decision

Defined in `supabase/migrations/20261226010000_expenses.sql`:

- **Integer paise.** `expenses.amount_paise` and `expense_shares.share_paise` are `bigint`. An
  expense is capped at one crore rupees, which catches typos.
- **Exact shares are stored, not the split method.** "Equal" and "custom" are choices in the app.
  The database stores what each person owes and refuses shares that don't add up to the total.
- **Writes only through functions.** `create_expense` saves an expense and its shares in one
  transaction. The payer and everyone sharing must be current members. The table API is read-only.
- **No editing; deleting is a flag.** A wrong expense is deleted and added again. `delete_expense`
  sets `deleted_at` and `deleted_by`. Only the person who added it or the group owner may do it.
- **Balances are computed, never stored.** `group_balances` sums the ledger, so a balance can't
  drift from the expenses behind it. The view uses `security_invoker`, so the caller's RLS applies.

## Consequences

- Balances always sum to zero in a group, which `simplifyDebts` relies on.
- Anyone in the group can add an expense for anyone else in it, including naming someone else as
  the payer. `created_by` records who did.
- Someone who leaves keeps their row in `group_balances`, so a debt doesn't vanish with them.
- An auth user who appears on an expense can't be hard-deleted without handling their ledger rows
  first. Account deletion will need to anonymise the profile instead.
- Settlements will be a second ledger table that the view also sums.
- Computing balances on read is cheap for a friend group. If it ever isn't, the view can become a
  cached table without changing the ledger.
