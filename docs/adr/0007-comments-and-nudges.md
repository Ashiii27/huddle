# ADR 0007: Comments hang off a plan or an expense, and nudges are limited by the database

- Status: accepted
- Date: 2026-12-28

## Context

The group chat stays on WhatsApp ([roadmap](../ROADMAP.md)), but a question about a plan or a bill
gets lost there. People also need a polite way to say "you haven't answered yet" without it turning
into pestering.

## Decision

Defined in `supabase/migrations/20261228000000_comments_and_nudges.sql`:

- **Every comment is about one plan or one expense.** There is no general place to post, so this can't
  grow into a chat. Comments are at most 300 characters, and replies go one level deep.
- **One `comments` table with a column per kind of thing**, each with a real foreign key, instead of a
  type name and a bare id. Photos and posts can add a column later.
- **Deleting a comment wipes its words** and keeps the empty row, so replies stay readable. This differs
  from expenses, where the record matters more than the wish to take something back.
- **Nudge limits live in the database.** For each plan a person gets at most one nudge a day, whoever
  sends it. For money it's one a day from one person to another, and only from someone who is owed to
  someone who owes.
- **A nudge about money is private** to the two people. A nudge about a plan is visible to the group, so
  everyone can see it's been done.

## Consequences

- Nudges and comments only show inside the app until notifications exist.
- Comments aren't live: they refresh when a screen opens or after you send one.
- "Once a day" means 24 hours since the last nudge, not since midnight.
- Comments can't be edited. Delete and write it again.
