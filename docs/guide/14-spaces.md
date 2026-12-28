# 14. Spaces

## The design

Discord gives each topic its own place, and that's worth copying. Its channels are live chat, and that isn't. So a
space holds **posts**, and posts hold **comments**: things worth finding a week later. See
[ADR 0010](../adr/0010-spaces.md).

## Extending a table that's in use

[Chapter 11](11-comments-and-nudges.md) chose one column per kind of thing. Now it pays off. Posts need a column, a
foreign key and a wider rule:

<!-- from: supabase/migrations/20261228030000_spaces.sql -->
```sql
alter table public.comments
  add column post_id uuid,
  add constraint comments_post_fkey foreign key (post_id, group_id) references public.posts (id, group_id) on delete cascade,
  drop constraint comments_check,
  add constraint comments_one_target check (num_nonnulls(plan_id, expense_id, post_id) = 1);
```

Every comment already in the table still passes, because it has exactly one of the three filled in. Old migrations are
never edited, so this lives in a new file.

## Changing a function while people are using it

`add_comment` needed a new parameter. There are two traps:

1. **Postgres tells functions apart by their parameters.** Adding one makes a *second* function with the same name, and
   calls become ambiguous. So the old one is dropped first.
2. **The old website is still open in someone's browser**, calling the function the old way. The new parameter comes with
   a default, so those calls still work:

<!-- from: supabase/migrations/20261228030000_spaces.sql -->
```sql
  words text, on_plan uuid default null, on_expense uuid default null, reply_to uuid default null, on_post uuid default null)
```

There's a test that calls it exactly like the old app did. **Whenever you change something shared, ask who's still using
the old version.**

## Who may delete what

Deleting a space removes *other people's* posts. That's a bigger power than deleting your own, so the rule changes with
the contents:

<!-- from: supabase/migrations/20261228030000_spaces.sql -->
```sql
  if not public.is_owner(target.group_id)
    and (target.created_by <> auth.uid() or exists (select 1 from public.posts p where p.space_id = sid)) then
```

Whoever opened it can delete it while it's empty. After that, only the group's owner can.

## The functions

[`20261228030000_spaces.sql`](../../supabase/migrations/20261228030000_spaces.sql)

- **`create_space`** allows 12 per group, and turns Postgres's "duplicate key" into "there is already a space with that
  name".
- **`delete_space`**, **`add_post`** and **`delete_post`** follow the usual pattern: find it, check it's yours to touch,
  do it.

## The app's side

[`spaces.ts`](../../src/lib/spaces.ts):
- **`loadSpaces`** gets every space with *only its newest post*, by limiting the nested list to one.
- **`loadSpace`** gets one with its posts, and **`loadPost`** gets a single post. **`toPost`** translates the row.
- **`loadRecentPosts`** feeds "Lately" on Home.
- **`unusedIdeas`** suggests spaces you don't have yet. An empty screen with four good buttons beats one with a form.
- **`createSpace`**, **`deleteSpace`**, **`addPost`** and **`deletePost`** call the database.

[`spaces-card.tsx`](../../src/components/spaces-card.tsx) is **`SpacesCard`**, on the Hangout tab.
[`space.tsx`](../../src/app/space.tsx) is **`SpaceScreen`**, and [`post.tsx`](../../src/app/post.tsx) is **`PostScreen`**.
The comments on a post are the same `Comments` component as before, with `kind="post"`. That's the reward for not copying
it.

Home needed one line to open the right screen, because the kinds are named after their routes:

<!-- from: src/app/(tabs)/index.tsx -->
```tsx
  return { pathname: `/${target.kind}`, params: { id: target.id } };
```

## Exercise

A space shows 50 posts. Design a "show older" button. What would you send to the database: a page number, or the date of
the last post you have? Think about what happens when someone posts while you're reading.
