# 3. The database and row level security

This is the most important chapter. If you only read one, read this.

## The problem

In a classic app your server checks who's asking before it hands over data. With Supabase, the app talks to
the database almost directly. Anyone can copy the public key out of the app and send their own requests:

```
GET /rest/v1/expenses?group_id=eq.<someone else's group>
```

If the only thing stopping them is that *our screens* never ask for that, there's no security at all.

## The answer: rules inside the database

Postgres can attach rules to a table. With **row level security** on, a query only ever sees rows a *policy*
allows. It doesn't matter who wrote the query or how clever it is.

## The first four tables

[`20261219000000_init_groups.sql`](../../supabase/migrations/20261219000000_init_groups.sql) creates them:

- **`profiles`**: your name and UPI ID. Its `id` is the same as your sign-in account's.
- **`groups`**: name, emoji and colour.
- **`memberships`**: who is in which group. One row per person per group.
- **`invites`**: covered in [chapter 6](06-groups-and-invites.md).

<!-- from: supabase/migrations/20261219000000_init_groups.sql -->
```sql
create table public.memberships (
  group_id   uuid not null references public.groups (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  role       public.member_role not null default 'member',
  joined_at  timestamptz not null default now(),
  left_at    timestamptz,               -- soft removal keeps history
  primary key (group_id, user_id)
);
```

Things to notice:

- `references ... on delete cascade` means deleting a group removes its memberships too. No orphans.
- `primary key (group_id, user_id)` makes it impossible to be in the same group twice.
- `left_at` is a **soft delete**. We don't erase the row when someone leaves, because old expenses still need
  their name.

## The one question: `is_member`

<!-- from: supabase/migrations/20261219000000_init_groups.sql -->
```sql
create or replace function public.is_member(gid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.memberships m
    where m.group_id = gid and m.user_id = auth.uid() and m.left_at is null
  );
$$;
```

Line by line:

- **`auth.uid()`** is the signed-in person, taken from their token. They can't fake it, because the token is
  signed.
- **`stable`** tells Postgres the answer won't change during one query, so it can avoid repeating work.
- **`security definer`** runs the function with *its owner's* rights. Without it we'd go in a circle: reading
  `memberships` needs the policy, the policy calls `is_member`, and `is_member` reads `memberships`.
- **`set search_path = ''`** is the seatbelt that goes with it. It forces us to write `public.memberships` in
  full, so nobody can slip in a fake table with the same name.

`is_owner` is the same question with `and m.role = 'owner'`.

## Using it

Every table that belongs to a group has a `group_id` and a policy that is nearly always this:

<!-- from: supabase/migrations/20261227020000_plans.sql -->
```sql
create policy plans_select on public.plans for select to authenticated using (public.is_member(group_id));
```

One rule, repeated everywhere, is easy to check. Fifty clever rules are not.

## `using` and `with check`

- **`using`** asks: may you touch this *existing* row?
- **`with check`** asks: may the row look like this *afterwards*?

You need both on updates. We learned this the hard way.

## Two bugs our own rules had

**1. Promote yourself to owner.** Members may update their own membership row, because that's how you leave.
But a policy checks *rows*, not *columns*, so a member could also set `role = 'owner'`. The fix is a column
grant:

<!-- from: supabase/migrations/20261219000000_init_groups.sql -->
```sql
revoke update on public.memberships from authenticated, anon;
grant update (left_at) on public.memberships to authenticated;
```

Now `left_at` is the only column anyone can change.

**2. Walk back in.** Someone removed from the group could set `left_at` back to `null` and return without an
invite. [`20261226000000`](../../supabase/migrations/20261226000000_membership_end_is_final.sql) made leaving a
one-way door:

<!-- from: supabase/migrations/20261226000000_membership_end_is_final.sql -->
```sql
create policy memberships_update on public.memberships for update to authenticated
  using (left_at is null and (public.is_owner(group_id) or user_id = auth.uid()))
  with check (left_at is not null and (public.is_owner(group_id) or user_id = auth.uid()));
```

Read it with the two questions above. You may only touch a row that's still active, and afterwards it must be
ended.

## Reads through tables, writes through functions

From expenses onwards, the app can't write to tables at all:

<!-- from: supabase/migrations/20261227020000_plans.sql -->
```sql
revoke all on public.plans, public.plan_options, public.plan_answers, public.plan_votes from anon, authenticated;
grant select on public.plans, public.plan_options, public.plan_answers, public.plan_votes to authenticated;
```

Every change goes through a database function, for three reasons:

1. **All or nothing.** An expense and its shares are saved together, or neither is.
2. **Rules policies can't express**, such as "the shares must add up to the total".
3. **Honest authorship.** The function writes `auth.uid()` as the author. The app never gets to say who you are.

The functions all follow one pattern, worth memorising:

1. Load the thing, locking it if two people might change it at once.
2. If it's missing **or not yours**, give the *same* error. Different errors would let a stranger discover
   which ids exist.
3. Check the rules.
4. Write.
5. `revoke ... from public, anon`, then `grant execute ... to authenticated`.

Step 5 is easy to forget, and Postgres lets *everyone* run a new function by default.

## Error codes

You'll see `using errcode = '42501'`. These are standard Postgres codes, and the tests check them:

| Code | We use it for |
| --- | --- |
| `42501` | You're not allowed |
| `22023` | That value makes no sense here |
| `P0002` | Not found, or not yours |
| `23514` | A table's own check refused it |

## Exercise

Write a policy, on paper, for a `notes` table where members can read notes but only the author can delete one.
Which of `using` and `with check` does a delete need, and why only that one?
