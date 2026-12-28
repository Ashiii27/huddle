# ADR 0009: Polls are one question, one vote each, and always close

- Status: accepted
- Date: 2026-12-28

## Context

Groups ask small questions all day: what to eat, which film. The planner is too heavy for those, and in the
chat the answers scroll away.

## Decision

Defined in `supabase/migrations/20261228020000_polls.sql`:

- **One question, 2 to 6 choices, one vote each.** The primary key on `(poll_id, user_id)` makes a second vote
  impossible, so voting again moves your vote.
- **Votes are open.** Everyone sees who chose what, as in the planner. A secret ballot is for strangers.
- **Every poll closes**, after 1, 3 or 7 days, so Home never fills with old questions.
- **Separate from plans.** A plan picks a time and place and can be confirmed. A poll only counts.
- **Deleting is real.** A poll isn't a record anyone needs later, unlike an expense.

## Consequences

- A tie is shown as a tie. Nobody has a casting vote.
- Polls can't be edited, so nobody's vote ends up on a question they weren't asked.
- "Decide for us" from the old plan isn't needed for now.
