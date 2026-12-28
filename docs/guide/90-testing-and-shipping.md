# Last chapter. Testing and shipping

## Four nets, each catching what the last one missed

| Net | Command | Catches |
| --- | --- | --- |
| Lint and types | `npm run lint`, `npm run typecheck` | Typos, forgotten `null`s, misused hooks |
| Unit tests | `npm test` | Wrong answers from pure functions |
| Database tests | `supabase test db` | Someone doing what they shouldn't |
| Using the app | A browser, as two people | Everything else |

### Unit tests

They sit in [`src/lib/__tests__`](../../src/lib/__tests__) and test functions that take a value and return a value.
There's no network and no screen, so they run in seconds. If something is hard to test, that usually means it's doing
two jobs.

### Database tests

[`supabase/tests`](../../supabase/tests) uses pgTAP. Each file starts a transaction, invents some people, pretends to be
each of them, and undoes everything at the end:

<!-- from: supabase/tests/rls_cross_group.test.sql -->
```sql
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
```

Those two lines mean "from now on, I'm Alice". Then we try things she shouldn't be able to do:

<!-- from: supabase/tests/rls_cross_group.test.sql -->
```sql
  $$ update public.memberships set role = 'owner' where user_id = '00000000-0000-0000-0000-00000000000c' $$,
  '42501', null, 'A member cannot promote themselves to owner');
```

**Test the attack, not only the happy path.** Every table that belongs to a group must have a test where someone from
another group tries to read it.

### Using the app

Here's what the other three missed and a browser found: sharing threw you out of the app, a shared link had no way
back, and the riskiest button on Home was the biggest. All of the code was "correct".

## Continuous integration

GitHub runs these files by itself:

- **[`ci.yml`](../../.github/workflows/ci.yml)** runs lint, types, unit tests and database tests on every pull request. It
  starts from a clean machine, so "it works on my laptop" doesn't count.
- **[`deploy-web.yml`](../../.github/workflows/deploy-web.yml)** builds and publishes the website whenever `main` changes.
- **[`supabase-keepalive.yml`](../../.github/workflows/supabase-keepalive.yml)** sends one tiny request a day, because
  free databases go to sleep after a week.

## Releasing in the right order

Merging publishes the website within minutes. If the new screens need a table that isn't live yet, everyone gets errors.
So:

1. Open a pull request. Wait for CI.
2. **Dry run** the migration: list what *would* run. If it isn't exactly what you expect, stop.
3. Apply it to the live database.
4. Compare the live structure with your local one.
5. Merge.
6. Look at the live site.

The migration goes first and only *adds* things, so the old website keeps working while the new one is on its way.

### A check that lied

Step 4 once reported "SAME". Both downloads had timed out, and it had compared two empty files. Now the comparison
fails unless both sides have hundreds of lines.

**Lesson:** when a check passes, ask what it would have said if it had done nothing at all.

## Exercise

Break a rule on purpose. In a local copy, remove `public.is_member(group_id)` from a policy, run `supabase db reset` and
`supabase test db`, and see which test notices. If none does, you've found a missing test.
