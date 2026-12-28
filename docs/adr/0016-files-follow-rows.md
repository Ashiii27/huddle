# ADR 0016: A file is as visible as the row that points to it

- Status: accepted
- Date: 2026-12-28

## Context

Shared photos already work this way ([ADR 0013](0013-photos-that-disappear.md)): the file is private, and a row in `photos`
decides who can open it. Profile pictures and receipts need files too, each with a different audience.

## Decision

Use the same rule for every kind of file. Each kind has its own private bucket, and its read policy asks whether you can see
a row that points to the file. The row's own policy then decides.

- **Profile pictures** (`avatars`): `profiles.avatar_url` holds the path. Visible to you and people you share a group with.
- **Receipts** (`receipts`): `expenses.receipt` holds the path. Visible to the group. Whoever added or paid the expense, or
  the group owner, can add, replace or remove one. Deleting the expense deletes the file, though the expense's own
  record stays. Up to 500 in each group, because storage is limited.
- You can only point at a file in your own folder. Without that check, someone who learned a path could point their own row at
  it and open it.
- **One clean-up for all of them.** `take_dead_files` names every file that no row points to, and `clean-photos` deletes them.
  Changing or removing a picture just changes the row.
- **We don't copy pictures from Google.** People choose one if they want to.

## Consequences

- One rule to understand and test, and no file can outlive its row for long.
- Every new bucket has to be added to `take_dead_files`, or its unused files stay forever.
- Pictures need short-lived private links. The app remembers them for 50 minutes, so screens don't wait for them each time.
