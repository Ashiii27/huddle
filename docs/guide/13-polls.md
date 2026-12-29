# 13. Quick polls

By now you've seen every idea this feature needs. That's the point of the chapter: a new feature in a healthy project
is mostly familiar pieces.

## The design

One question, 2 to 6 choices, one vote each, and it always closes. See [ADR 0009](../adr/0009-quick-polls.md).

## Let the key do the work

How do you stop someone voting twice? You could check first, then insert. But between the check and the insert, a
second tap can sneak in. Instead, make a second vote *impossible to store*:

<!-- from: supabase/migrations/20261228020000_polls.sql -->
```sql
  primary key (poll_id, user_id),        -- one vote each
```

Then voting again just moves your vote:

<!-- from: supabase/migrations/20261228020000_polls.sql -->
```sql
  on conflict (poll_id, user_id) do update set option_id = excluded.option_id;
```

**The best check is one the database can't skip.** Reach for a key or a constraint before you write an `if`.

There's a second quiet one. This foreign key makes sure your choice belongs to *this* poll and not another:

<!-- from: supabase/migrations/20261228020000_polls.sql -->
```sql
  foreign key (option_id, poll_id) references public.poll_options (id, poll_id) on delete cascade
```

## The functions

[`20261228020000_polls.sql`](../../supabase/migrations/20261228020000_polls.sql)

- **`create_poll`** saves the question and its choices together. `unnest ... with ordinality` turns the list into rows
  *numbered in order*, so "Pizza" stays first.
- **`vote_poll`** adds, moves or, with a `null` choice, removes your vote.
- **`delete_poll`** really deletes. Nobody needs last week's lunch poll as evidence.

## Sharing a pattern

Who's around had a small helper: block double taps, try the thing, show the error, reload. Polls needed exactly the same.
That's the second use, so it became a hook, [`use-action.ts`](../../src/hooks/use-action.ts):

<!-- from: src/hooks/use-action.ts -->
```ts
  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await action();
      successHaptic();
    } catch (actionError) {
      setError((actionError as { message?: string }).message ?? 'Something went wrong. Try again.');
    }
    after();
    setBusy(false);
```

**`useAction`** takes what to do *after*, and gives back `run`, `busy` and `error`. A button is now one line:
`run(() => deletePoll(...))`.

## When dropping a tap is wrong

`if (busy) return;` is right for "Delete" and wrong for a vote. A run-through with three made-up friends caught it: tap Pizza, then
Dosa a moment later, and the second tap was **thrown away without a word**. On slow mobile data that moment lasts seconds.

So votes, reactions and "I'm in" use [`use-choice.ts`](../../src/hooks/use-choice.ts) instead:

- **`useChoice`** shows your tap at once and saves behind it. If saving fails, it goes back to what the server says and tells you.
- **`latestOnly`**, in [`latest-only.ts`](../../src/lib/latest-only.ts), saves one at a time and, of the taps that came meanwhile, only the
  newest. Tap Pizza, Idli, Dosa, and Idli is never sent. Your last tap wins, which is what you meant.

`useChoice` changes the ticked box. **`withMyVote`** and **`withMyReaction`** move your name to match, so the counts never disagree with it.

## The app's side

[`polls.ts`](../../src/lib/polls.ts):
- **`loadGroupPolls`** loads open polls and ones from the last week.
- **`isPollOpen`**, **`myChoice`** and **`winners`** are pure. `winners` returns a *list*, because ties happen, and a
  function that hides a tie is lying.
- **`createPoll`**, **`votePoll`** and **`deletePoll`** call the database.

[`polls.tsx`](../../src/components/polls.tsx):
- **`Polls`** shows all of them on Hangout. Open ones are yellow slips. Closed ones shrink to a line each, and open again when tapped. Home puts the ones waiting for you in [its pile](10-home.md), where `votedHere`
  keeps a poll after you vote. Without it, the poll vanished the moment you tapped, and you never saw the result.
- **`PollSlip`** is what's written on one poll, wherever it is, and **`pollResult`** writes the ending. Whoever asked can delete it on
  Hangout, even while it's open: a typo shouldn't stay up for a week.

[`new-poll.tsx`](../../src/app/new-poll.tsx) is **`NewPollScreen`**. Its `change` function adds an empty box as you fill
the last one, so there's no "add choice" button to look for.

## Exercise

Allow voting for *several* choices. Which line in the migration changes? What else breaks?
