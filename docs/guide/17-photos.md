# 17. Photos that disappear

The biggest feature so far, with two firsts: storing *files*, and running our own code on a server.

## Start with the promise

"This disappears after 24 hours." Before any code, write down what that has to mean:

1. After 24 hours nobody can open it, not even whoever took it.
2. The file is deleted, not just hidden.
3. Hidden details, like *where* it was taken, never leave the phone.

Each one needs different machinery. See [ADR 0013](../adr/0013-photos-that-disappear.md).

## Files and rows

A database is bad at holding big files, so the picture goes in a **bucket**, a folder on Supabase's storage server. A row
in `photos` says who shared it, where the file is, and when it expires.

The clever part is that **the row is the key to the file**. This is the rule for opening one:

<!-- from: supabase/migrations/20261228060000_photos.sql -->
```sql
create policy photos_read on storage.objects for select to authenticated
  using (bucket_id = 'photos' and exists (select 1 from public.photos p where p.path = objects.name));
```

It asks, "can you see a row that points to this file?" And that follows the rule on the table:

<!-- from: supabase/migrations/20261228060000_photos.sql -->
```sql
create policy photos_select on public.photos for select to authenticated
  using (public.is_member(group_id) and expires_at > now());
```

Members only, until it expires. We never wrote a second set of rules for files. That's promise 1.

## Uploading

**`can_upload_photo`** decides who may put a file where. The name has to be `<group>/<you>/<something>.jpg`, in your own
group, under your own id. It checks the shape *first*, because turning a strange name into an id would crash instead of
politely saying no.

Then there are two steps. The app uploads the file, and **`add_photo`** makes the row, after checking the file exists and
is yours. What if the phone dies in between? A file is left with no row. Nobody can see it, and the clean-up takes it. **When
a job has two steps, always ask what's left behind if the second never happens.**

**`delete_photo`** only removes the row. From that moment nobody can open the file, and the clean-up below deletes it.

## Really deleting

You'd think `delete from storage.objects` would do it. It removes the *entry* and leaves the *file*, forever. Only the
storage server can delete it, and that needs the project's **secret key**, which can do anything and must never be in the
app.

So this is the first thing that needs our own server code. An **Edge Function** is a small program that Supabase runs when
someone calls its address:

<!-- from: supabase/functions/clean-photos/index.ts -->
```ts
Deno.serve(async () => {
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, secretKey());

  const { data, error } = await supabase.rpc('take_dead_files');
  if (error) {
    console.error('Could not list dead files', error);
    return Response.json({ error: 'could not list files' }, { status: 500 });
  }
  const dead = data as { bucket: string; file: string }[];
  let failed = false;
  for (const bucket of new Set(dead.map((row) => row.bucket))) {
    const files = dead.filter((row) => row.bucket === bucket).map((row) => row.file);
    const { error: removeError } = await supabase.storage.from(bucket).remove(files);
    if (removeError) {
      // The files are still there, so the next run finds them again.
      console.error('Could not delete files', bucket, removeError);
      failed = true;
    }
  }
  if (failed) return Response.json({ error: 'could not delete files' }, { status: 500 });
  return Response.json({ deleted: dead.length });
});
```

**`secretKey`** reads the key from the server's own environment. It isn't in our code or on GitHub.

What to delete is decided in the database. `take_dead_files` came later, when [chapter 21](21-profile-pictures.md) added more
kinds of file. For photos it uses **`take_dead_photos`**:

<!-- from: supabase/migrations/20261228060000_photos.sql -->
```sql
    select o.name from storage.objects o
    where o.bucket_id = 'photos' and o.created_at < now() - interval '1 hour'
      and not exists (select 1 from public.photos p where p.path = o.name)
    order by o.created_at limit 1000;
```

Read it as "every file that no row points to". It doesn't list the reasons. Expired, deleted, abandoned halfway, group gone:
all the same. **One simple rule that covers every case beats five special cases**, and it repairs itself, because whatever
fails now is found again in an hour.

[`clean-photos.yml`](../../.github/workflows/clean-photos.yml) calls it every hour.

## Is an open door safe?

Anyone could call that function. Think it through: it takes no input, and it deletes only what's already dead. The worst
someone can do is tidy up early. If it accepted *a file name*, it'd be a disaster.

## Hidden details

A phone photo carries its location, the time and the phone model. To remove them, we don't hunt for each one. We **draw the
picture again** and save the drawing:

<!-- from: src/lib/photo-files.ts -->
```ts
export async function shrinkPhoto(uri: string, longestSide = LONGEST_SIDE): Promise<string> {
  // The limits apply while loading, so a huge photo never sits in memory at full size.
  const picture = await ImageManipulator.manipulate(uri, { maxWidth: longestSide, maxHeight: longestSide }).renderAsync();
  const saved = await picture.saveAsync({ format: SaveFormat.JPEG, compress: 0.7 });
  return saved.uri;
}
```

A new picture has only pixels. It also goes from about 5 MB to 300 KB. The browser test uploads a photo with a location
inside, then checks that the stored file has none.

## The app's side

[`photo-files.ts`](../../src/lib/photo-files.ts) touches the phone: **`pickPhoto`**, **`takePhoto`** and **`shrinkPhoto`**.
It's separate from the rest so tests can load [`photos.ts`](../../src/lib/photos.ts) without native code:

- **`loadPhotos`** and **`loadPhoto`** get rows, then **`withLinks`** asks for private links to all their files at once.
- **`loadRecentPhotos`** is for Home, which only mentions them. No files, no links.
- **`timeLeft`** rounds *down*. Never promise more time than there is.
- **`sharePhoto`** does the two steps, and **`deletePhoto`** removes the row.

[`photos-card.tsx`](../../src/components/photos-card.tsx) is **`PhotosCard`**,
[`add-photo.tsx`](../../src/components/add-photo.tsx) is **`AddPhoto`**, which chooses, previews and shares one, and [`photo.tsx`](../../src/app/photo.tsx) is
**`PhotoScreen`**.

## Exercise

A friend saves a link and opens it 50 minutes later, just after the photo expired. What happens? Find the constant that
decides it. What would it cost to make it one minute?
