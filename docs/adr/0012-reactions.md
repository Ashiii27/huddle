# ADR 0012: One reaction each, from six emoji

- Status: accepted
- Date: 2026-12-28

## Context

Most posts and comments deserve a laugh, not a sentence. Without reactions people either write "haha" or stay quiet,
and whoever posted thinks nobody saw it.

## Decision

Defined in `supabase/migrations/20261228050000_reactions.sql`:

- **Six emoji:** ❤️ 😂 🔥 👍 😮 😢. A full picker is slower to use than typing "haha".
- **One each, per thing.** Choosing another replaces it, and tapping yours takes it back.
- **Everyone sees who reacted.**
- **On posts, comments and statuses**, and photos when they exist. Not on expenses: money isn't for hearts.
- **One table with a column per kind**, like comments ([ADR 0007](0007-comments-and-nudges.md)).
- **Reactions never appear under "Lately".** They'd bury the things worth opening.

## Consequences

- Another emoji needs a migration, because the database holds the list.
- Reacting to a status doesn't mean you're coming. "I'm in" stays separate.
