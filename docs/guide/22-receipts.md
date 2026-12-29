# 22. Receipts

A photo of the bill on an expense, so nobody has to ask "what was ₹1,240 for?"

## The third time is quick

By now this is a recipe, and [ADR 0016](../adr/0016-files-follow-rows.md) wrote it down:

1. A private bucket.
2. A rule for uploading: **`can_upload_receipt`**, your own folder in your own group.
3. A column that points to the file: `expenses.receipt`.
4. A rule for reading, that asks whether you can see the row.
5. A line in `take_dead_files`, so nothing is left behind.

[`20261228090000_receipts.sql`](../../supabase/migrations/20261228090000_receipts.sql) follows it step by step:

<!-- from: supabase/migrations/20261228090000_receipts.sql -->
```sql
create policy receipts_read on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and exists (
    select 1 from public.expenses e where e.receipt = objects.name and e.deleted_at is null));
```

`e.deleted_at is null` is the one new thought. A deleted expense keeps its *row*, because money needs a trail. Its photo
isn't needed for that, so it goes.

## Who may change it?

Profile pictures were easy: it's your face. A receipt is about shared money, so **`set_receipt`** allows whoever added the
expense, whoever paid, and the group owner. Everyone else can look.

You also have to have uploaded the file *yourself*. Otherwise, you could attach a friend's private file to your own expense
and open it, the same attack as in the last chapter. Again there's a test, "Or open it by claiming it for his own expense".

## The app's side

- [`receipts.ts`](../../src/lib/receipts.ts): **`loadReceipt`** gets a link, **`saveReceipt`** uploads and attaches,
  **`removeReceipt`** detaches, and both of those use **`setReceipt`**.
- [`receipt-card.tsx`](../../src/components/receipt-card.tsx): **`ReceiptCard`**. If there's no receipt and you can't add one,
  it shows nothing, instead of an empty box you can do nothing about. **`Receipt`** shows the bill small first, always the same
  height. It used to grow when the picture arrived, and push the button you were about to tap out from under your thumb.
- [`whole-picture.tsx`](../../src/components/whole-picture.tsx): **`WholePicture`** came out of the photo screen, because a tall
  bill needs exactly what a tall photo needs.

## Why not one function for all uploads?

`sharePhoto`, `saveAvatar` and `saveReceipt` look alike. We share the parts that are *the same thing*: reading the file, naming
it, shrinking it, showing it. But the rules in the database stay separate, even though they look alike too. If photos one day
allow 50 a day, receipts shouldn't change with them.

**Share code that changes for the same reason. Repeat code that only looks the same today.**

The demo has a receipt too, drawn by **`bill`** in [`demo-data.ts`](../../src/lib/demo-data.ts). **`drawing`** turns it into
Base64, because Android can't show a picture inside a link any other way. Browsers can, so nobody noticed until we used a phone.

## Exercise

Add a small 📎 next to expenses with a receipt in the Money tab. What is the least you need to load to know?
