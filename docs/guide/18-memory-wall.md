# 18. The Memory Wall

## The question before the code

Who may keep a photo? The easy answer is "anyone who likes it". But everyone shared theirs expecting it to be gone
tomorrow. So only *you* can keep yours, and not even the group's owner can do it for you. See
[ADR 0014](../adr/0014-memory-wall.md).

Rules like this are product decisions, not technical ones. **Notice when code is about to decide something about people,
and decide it on purpose.**

## Changing one value instead of ten rules

The obvious way is a new `kept` column. Then every rule that says "not expired" must become "not expired, *or* kept". We
had that check in seven places: the photo rule, comments, reactions, deleting, the clean-up. Miss one, and the clean-up
deletes someone's memories.

Postgres has a date called `infinity`. It's a real value, later than every other. So keeping a photo is just this:

<!-- from: supabase/migrations/20261228070000_memory_wall.sql -->
```sql
  update public.photos set expires_at = 'infinity' where id = pid;
```

"Is it still visible?" was always `expires_at > now()`. For a kept photo that's now true forever. Nothing else changed.

**Before adding a flag, look for a value of what you already have that means the same thing.**

The app has one place that knows about it. JavaScript can't read `infinity` as a date, so it becomes `null`:

<!-- from: src/lib/photos.ts -->
```ts
    expiresAt: row.expires_at === KEPT ? null : new Date(row.expires_at),
```

## The functions

[`20261228070000_memory_wall.sql`](../../supabase/migrations/20261228070000_memory_wall.sql)

- **`keep_photo`** checks it's yours and sets the date.
- **`check_wall_space`** allows 1,000 per group. It's a helper for the other two, and the app can't call it.
- **`add_photo`** can now take a plan. Only one that's confirmed and has started: photos of something that hasn't happened
  would be strange. Those are kept from the start.

## The app's side

[`photos.ts`](../../src/lib/photos.ts) gained:
- **`loadKeptPhotos`** and **`loadPlanPhotos`**, two more ways to ask for photos. Both end in `withLinks`, like the others.
- **`toSource`** gives each picture a private link and a *cache key*. The link is new every time, so without the key a phone
  would download the same photo again on every visit.
- **`byMonth`** walks the list once and starts a new group when the month changes. It works because the list is already in
  order.
- **`keepPhoto`** calls the database.

Two components came out of `PhotosCard`, because the plan screen needed them too:
- [`add-photo.tsx`](../../src/components/add-photo.tsx): **`AddPhoto`** chooses, previews, captions and shares.
- [`photo-grid.tsx`](../../src/components/photo-grid.tsx): **`PhotoGrid`** shows squares, three to a row. **`gridRows`**, in `photos.ts`, puts any left over in the *first* row, where they're
  drawn larger. Four photos become one big and three small, not three and a gap.

[`plan-photos.tsx`](../../src/components/plan-photos.tsx) is **`PlanPhotos`**, for a plan that's over, and
[`memories.tsx`](../../src/app/memories.tsx) is **`MemoriesScreen`**.

## A bug worth remembering

The first version of the grid showed nothing. No error, and the photos were in the page, but with no width. The size was
on the `Pressable` inside a `Link`, as a style *function*, and `Link` quietly throws those away. So the size moved to a
`View` around the link.

Unit tests couldn't see it. The browser test failed because it asks for a *visible* photo, not just one that exists. **Test
what the person sees.**

## Exercise

The wall loads full photos to show small squares. Design a fix: when would you make the small version, where would you
store it, and what has to change in `take_dead_photos`?
