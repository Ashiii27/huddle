# ADR 0014: You keep your own photos, and plans keep theirs

- Status: accepted
- Date: 2026-12-28

## Context

Some photos deserve more than 24 hours. But everyone who shared one did so expecting it to disappear
([ADR 0013](0013-photos-that-disappear.md)), so keeping can't be somebody else's choice.

## Decision

Defined in `supabase/migrations/20261228070000_memory_wall.sql`:

- **Only whoever shared a photo can keep it.** Not even the group owner can. This was the suggested answer to an open
  question in the [roadmap](../ROADMAP.md); say so if the group disagrees.
- **A kept photo expires at `infinity`**, a real Postgres date later than all others. Every existing rule keeps working,
  with no second "is it kept?" check to forget.
- **Photos added to a plan are kept from the start.** The button says so. They can be added once a confirmed plan has
  started, by anyone in the group.
- **There's no "un-keep".** To take a photo off the wall, delete it.
- **A group can keep 1,000 photos.** At about 300 KB each that's 300 MB of the free plan's 1 GB.

## Consequences

- Someone who leaves the group leaves their kept photos behind, and only the owner can then delete them.
- Three groups with full walls would fill the free plan.
- The wall shows full-size photos as small squares, 24 at a time. Separate small versions would load faster and are worth
  adding if it feels slow.
