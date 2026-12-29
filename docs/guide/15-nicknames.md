# 15. Nicknames and titles

## The design

In real groups, *other people* give you your nickname. So any member can name any member, and anyone can remove what they
were given. See [ADR 0011](../adr/0011-group-personality.md).

## Think like someone misusing it

Before building, ask: **how could a bored or annoyed friend abuse this?** Names appear next to money. If Carol nicknames
herself "Alice", then "You pay Alice" sends the money to Carol. So:

<!-- from: supabase/migrations/20261228040000_group_personality.sql -->
```sql
  if exists (
    select 1 from public.memberships m join public.profiles p on p.id = m.user_id
    where m.group_id = gid and m.user_id <> who and m.left_at is null
      and lower(new_nick) in (lower(btrim(p.name)), lower(m.nickname))
  ) then
```

Two more guards: the members list always shows the real name too, and a UPI payment always carries the real one.

You won't catch everything. "Al1ce" gets through, and the ADR says so. Writing down what you *didn't* solve is part of
the job.

## One place for names

Every screen already got its names from one function. So showing nicknames across the whole app took one change, in
[`people.ts`](../../src/lib/people.ts):

<!-- from: src/lib/people.ts -->
```ts
      name: (active ? row.nickname : null) ?? realName,
```

If ten screens had each loaded names their own way, this would've been ten changes, and we'd have missed two.
**Duplicated code isn't expensive when you write it. It's expensive when you change it.**

- **`toPeople`** joins members to profiles and picks the name to show. It's pure, so the odd cases are easy to test.
- **`loadPeople`** fetches both and hands them over. It used to live in `expenses.ts`. Once five features needed it, it
  got its own file.
- **`nameMember`** calls the database function **`name_member`**, which cleans the text and saves it.
- **`saveGroupLook`** saves the banner.

## A surprise in old code

The banner needed owners to edit a new `motto` column. They already could, and that was the problem: the old rule let
them change *every* column, including `created_by`. Rules check rows, so the columns need their own limit:

<!-- from: supabase/migrations/20261228040000_group_personality.sql -->
```sql
revoke update on public.groups from authenticated, anon;
grant update (name, emoji, color, motto) on public.groups to authenticated;
```

It's the same trap as in [chapter 3](03-database.md), in another table. **When you find a bug, look for its siblings.**

## A quiet failure

When a rule blocks an update, Postgres doesn't complain. It changes zero rows and reports success. So `saveGroupLook`
asks for the changed row back with `.select('id').single()`. No row means an error, instead of a "Saved!" that isn't true.

## The app's side

- [`members-card.tsx`](../../src/components/members-card.tsx): **`MembersCard`** lists everyone, and **`NameEditor`** opens
  under the person you tap.
- [`group-banner.tsx`](../../src/components/group-banner.tsx): **`GroupLookCard`** is the owner's editor. At the top it shows the
  same [`Invitation`](../../src/components/invitation.tsx) a friend sees on an invite, with your draft in it, so the preview can't be wrong.

## Exercise

Show each person's title next to their name in "Who's around". Which file do you need to change, and which don't you?
