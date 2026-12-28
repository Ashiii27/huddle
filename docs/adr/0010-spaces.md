# ADR 0010: Spaces are boards with posts, not channels with chat

- Status: accepted
- Date: 2026-12-28

## Context

Discord's best idea for a friend group is a place per topic, so trip plans don't drown in memes. Its channels
are live chat, though, and chat stays on WhatsApp ([roadmap](../ROADMAP.md)).

## Decision

Defined in `supabase/migrations/20261228030000_spaces.sql`:

- **A space holds posts, and posts hold comments.** Newest first, no typing indicator, nothing live. It suits
  things worth finding again.
- **Posts reuse the comments table**, through a new `post_id` column, as [ADR 0007](0007-comments-and-nudges.md)
  planned.
- **Anyone can open a space**, up to 12 in a group. No permissions, categories or private spaces.
- **Deleting a space deletes its posts**, so once it has any, only the group owner can. Whoever opened it can
  delete it while it's empty.

## Consequences

- `add_comment` gained a parameter. Older calls still work, so a browser with the previous website open isn't
  broken during a release.
- Posts can't be edited. Delete and write it again, like comments.
- A space shows its latest 50 posts. Older ones stay in the database, with no way to reach them yet.
- Posts are text only until photos exist.
