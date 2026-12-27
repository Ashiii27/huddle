# ADR 0006: Plans offer options, members tick what works, one person confirms

- Status: accepted
- Date: 2026-12-27

## Context

Planning a hangout in a group chat loops on "when are you free?". The planner has to turn that into
a decision without everyone sharing a calendar.

## Decision

Defined in `supabase/migrations/20261227020000_plans.sql`:

- **Offered times, not open availability.** Whoever makes a plan offers 1 to 10 times and up to 10
  places. Everyone ticks all that work for them, and the most ticks is the best option.
- **One table for times and places.** A `plan_options` row holds one or the other, so voting and
  confirming work the same way for both.
- **An answer is separate from its votes.** `plan_answers` records who has replied, so "nothing works
  for me" isn't mistaken for silence. `answer_plan` replaces a person's whole answer at once.
- **A person decides, not the count.** The maker or the group owner confirms. The app preselects the
  most popular options but doesn't force them.
- **Deadlines stop votes only.** After `votes_close_at` nobody can change their answer, and the plan
  waits to be confirmed. Nothing has to run on a schedule.
- **Plans aren't edited.** A wrong plan is cancelled and made again, so nobody's vote ends up attached
  to something they didn't agree to. Cancelling hides the plan and keeps the record.

## Consequences

- Times are stored as `timestamptz` and shown in each phone's own time zone.
- Votes from people who have left the group stay in the database, but the app doesn't count them.
- The app offers five start times a day for the next 14 days. The database accepts any time within a
  year, so a time picker can come later without a migration.
- Nobody is told about a new plan until notifications exist. For now it shows on Home.
