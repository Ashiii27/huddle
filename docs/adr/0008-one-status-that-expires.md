# ADR 0008: One status per person, which expires and leaves no history

- Status: accepted
- Date: 2026-12-28

## Context

The roadmap lists two things: "who's around" (I'm free, up for chai) and a mood. Both answer "what's up
with you right now?", and two separate settings would mean two cards, two sets of rules and more to keep
up to date.

## Decision

Defined in `supabase/migrations/20261228010000_statuses.sql`:

- **One status per person per group**, holding an emoji, an optional few words, and whether friends can
  join. An invitation can be joined; a mood can't.
- **Every status ends by itself.** The app uses 3 hours for invitations and 24 for moods, and the
  database refuses anything longer than a day. A forgotten "I'm free" is worse than none.
- **No history.** Setting a status deletes the last one, along with who joined it. Nobody can look back
  at what someone was doing.
- **Expired statuses are hidden by row level security** rather than by a scheduled job. They're deleted
  the next time anyone in the group sets a status.
- **Joining is only a signal.** It doesn't make a plan. If a time needs agreeing, that's the planner.

## Consequences

- Setting a mood replaces "Up for chai", and the other way round.
- An expired row can stay in the database, unreadable to everyone, until the group's next status.
- No location is used or stored. "Around" means what a person chose to say.
- Friends only see a status when they open the app, until notifications exist.
