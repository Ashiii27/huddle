# 21. Profile pictures

## Look for the rule you already have

We solved private files in [chapter 17](17-photos.md): the file is locked away, and a *row* decides who may open it. A profile
picture is the same problem with a different row. `profiles` already had an unused `avatar_url` column from day one, and a
policy saying who can read a profile: you, and people you share a group with.

[`20261228080000_profile_pictures.sql`](../../supabase/migrations/20261228080000_profile_pictures.sql):

<!-- from: supabase/migrations/20261228080000_profile_pictures.sql -->
```sql
create policy avatars_read on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and exists (select 1 from public.profiles p where p.avatar_url = objects.name));
```

Read it aloud: "you can open this file if you can see a profile that points to it". We wrote no new rule about *who*.
We wrote it down as [ADR 0016](../adr/0016-files-follow-rows.md), so the next kind of file works the same way.

## Now attack it

Whenever a row opens a door, ask: **can I write a row that opens someone else's?**

You can edit your own profile. So set *your* `avatar_url` to *my* file's path. Now a profile you can see (yours) points to my
file, and it opens. The fix is one line:

<!-- from: supabase/migrations/20261228080000_profile_pictures.sql -->
```sql
  add constraint profiles_avatar_is_own check (avatar_url ~ ('^' || id::text || '/[0-9a-z]{8,40}\.jpg$'));
```

Your profile can only point into your own folder. The test for it is called "Even by claiming her file as his".

**`can_upload_avatar`** lets you upload only into your own folder, ten times a day.

## One clean-up for every bucket

When you change your picture, the row changes and the old file is left behind. **`take_dead_files`** lists every file that no
row points to, in any bucket. The [clean-up function](../../supabase/functions/clean-photos/index.ts) from chapter 17 now asks
that, and deletes bucket by bucket. If one bucket fails, the others still get cleaned.

`take_dead_photos` is still there, and the new function calls it. For a few minutes during a release, the *old* clean-up
code runs against the *new* database. **Add first, remove later.**

## Remembering answers

Almost every screen shows people, so almost every screen would now ask for picture links. **`loadAvatars`** in
[`avatars.ts`](../../src/lib/avatars.ts) remembers them:

<!-- from: src/lib/avatars.ts -->
```ts
  const missing = paths.filter((path) => (known.get(path)?.until ?? 0) <= now);
```

This is a **cache**, and every cache has one hard question: *when is the answer out of date?* Here it's easy. A link works for
60 minutes, so we reuse it for 50. And a changed picture gets a new path, so an old link can never show the wrong one.

If links can't be loaded, people see initials. **A decoration should never break a page.**

- **`saveAvatar`** uploads and then points your profile at the file. **`removeAvatar`** clears it. Both use **`setAvatar`**.
- **`readFile`** and **`newFileName`** in [`uploads.ts`](../../src/lib/uploads.ts) came out of `sharePhoto`, now that two
  features need them.
- **`Avatar`** in [`avatar.tsx`](../../src/components/avatar.tsx) shows the picture or an initial. `[...name][0]` rather than
  `name[0]`, because an emoji is two characters long to JavaScript and would be cut in half. **`toneOf`** picks the colour
  behind it from the person's id, so it's the same everywhere. **`Faces`** overlaps a few. **`toPeople`** gives each person
  theirs.
- **`ProfilePicture`** in [`profile-picture.tsx`](../../src/components/profile-picture.tsx) appears when you tap yourself in
  the member list.

## Exercise

Someone leaves the group. Can they still open your picture? Can you open theirs? Find the answer in the policy on `profiles`,
then in `toPeople`.
