# 9. The Hangout Planner

## Design first

"When are you free?" goes round in circles because it's an open question. The planner asks a closed one: *here are
four times, tick what works*. Someone then decides. See [ADR 0006](../adr/0006-hangout-plans.md).

## The tables

[`20261227020000_plans.sql`](../../supabase/migrations/20261227020000_plans.sql)

- **`plans`**: the title, an optional deadline, and what was confirmed.
- **`plan_options`**: one row per time *or* place.
- **`plan_votes`**: who ticked what.
- **`plan_answers`**: who has replied at all.

Why have that last one? Someone who ticks nothing might mean "none of these work", or might not have looked yet.
Those are very different, and without `plan_answers` you couldn't tell them apart.

An option is a time or a place, never both, and the table enforces it:

<!-- from: supabase/migrations/20261227020000_plans.sql -->
```sql
  check (num_nonnulls(starts_at, place) = 1),
```

## The functions

- **`create_plan`** takes 1 to 10 future times, up to 10 places, and maybe a deadline.
- **`answer_plan`** *replaces* your whole answer. Sending the full list each time is much simpler than "add this,
  remove that", and sending it twice does no harm. The word for that is **idempotent**.
- **`confirm_plan`** is for whoever made the plan, or the group's owner.
- **`cancel_plan`** hides it.

Answering takes a *shared* lock and confirming takes an *exclusive* one. Many people can answer at once, but nobody's
answer can slip in while the plan is being confirmed.

## Dates

[`plan-times.ts`](../../src/lib/plan-times.ts) is all pure functions:

- **`nextDays`** and **`slotsOn`** build the days and times to choose from.
- **`formatDay`**, **`formatTime`** and **`formatWhen`** write them for people.
- **`bestOption`** finds the one with the most votes.

`nextDays` and `slotsOn` take `now` as an argument instead of asking the clock. That's what makes them testable: a
test can say "pretend it's 4 pm on 30 December". **Pass the time in** and you'll never have a test that only fails at
midnight.

## The app's side

[`plans.ts`](../../src/lib/plans.ts):

- **`loadGroupPlans`** fetches plans with their options and votes in one request, then ignores votes from people who
  have left.
- **`lastTime`** is when the plan happens, or the latest it still could.
- **`isVotingOpen`** is the single place that answers that question. Home, the list and the plan page all call it, so
  they can't disagree.
- **`createPlan`**, **`answerPlan`**, **`confirmPlan`** and **`cancelPlan`** call the database.

[`new-plan.tsx`](../../src/app/new-plan.tsx) has **`toggleTime`**, **`addPlace`** and **`save`**. Times are kept as
numbers, because two `Date` objects for the same moment aren't `===` equal.

[`plans.tsx`](../../src/app/(tabs)/plans.tsx) lists them. **`decidingStatus`** and **`whenAndWhere`** write the small
line under each, and **`PlanRow`** draws one.

[`plan.tsx`](../../src/app/plan.tsx) is one plan:

- **`Answers`** shows the options and everyone's votes.
- **`Manage`** confirms or cancels, starting from the most popular option.
- **`ShareToWhatsApp`** is in the next chapter.

[`use-answer.ts`](../../src/hooks/use-answer.ts) holds your ticks before you send them. It began inside `plan.tsx`. When
Home needed the same thing, it moved into a hook. **Share code the second time you need it, not the first.**

## Exercise

`saved` in `use-answer.ts` is calculated, but `draft` is state. Why is `draft` `null` at the start, and not a copy of
`saved`?
