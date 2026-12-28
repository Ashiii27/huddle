# 16. Reactions

## The design

Six emoji, one each per thing. Pick another and it replaces yours, tap your own and it's gone. See
[ADR 0012](../adr/0012-reactions.md).

## A handy fact about empty values

Reactions can be on a post, a comment or a status, with a column for each. You may leave one per *thing*. That's three
rules:

<!-- from: supabase/migrations/20261228050000_reactions.sql -->
```sql
  unique (post_id, user_id),
  unique (comment_id, user_id),
  unique (status_id, user_id),
```

Wait: a reaction on a comment has an empty `post_id`. If you react to two comments, don't you have two rows with
`(empty, you)`, breaking the first rule? No, because **in SQL, empty never equals empty**. `null` means "unknown", and two
unknowns aren't the same. That usually trips people up. Here it does the work for us.

## Replace by deleting first

**`react`** removes your old reaction and then adds the new one, if there is one:

<!-- from: supabase/migrations/20261228050000_reactions.sql -->
```sql
  delete from public.reactions r
  where r.user_id = auth.uid()
    and (r.post_id = on_post or r.comment_id = on_comment or r.status_id = on_status);
  if icon is not null then
    insert into public.reactions (group_id, post_id, comment_id, status_id, user_id, emoji)
    values (gid, on_post, on_comment, on_status, auth.uid(), icon);
  end if;
```

The three comparisons use the same fact again. `r.post_id = null` is never true, so only the filled-in one matches.
Before that, the function locks your membership row. Two quick taps then wait their turn instead of colliding.

## Privacy by inheritance

A status disappears when it expires. Its reactions must too, or they'd reveal it existed. The rule asks whether *you* can
see the status:

<!-- from: supabase/migrations/20261228050000_reactions.sql -->
```sql
create policy reactions_select on public.reactions for select to authenticated
  using (public.is_member(group_id) and (status_id is null or exists (select 1 from public.statuses s where s.id = status_id)));
```

That inner question follows the rules on `statuses`, including the expiry. We didn't repeat "and not expired" here, so
nobody can forget to update it.

## The app's side

[`reactions.ts`](../../src/lib/reactions.ts):
- **`toReactions`** translates rows.
- **`groupReactions`** puts them in a *fixed* order. Sorting by most used sounds nicer, but the buttons would swap places
  under your thumb.
- **`reactionSummary`** is the one-line version for lists.

[`reactions.tsx`](../../src/components/reactions.tsx): **`Reactions`** shows what's there and opens the six choices.
**`EmojiButton`** is one of them. Look at its `accessibilityLabel`: a screen reader says "❤️ from Dev, Asha" instead of
"❤️ 2".

The same component sits on posts, comments, replies and statuses. It takes a `kind` and an `id`, and never knows where it
is. Anything you put inside it goes on the same line, before the emoji.

In a list of posts, the whole card is already a button, so reactions there are plain text. **Don't put buttons inside
buttons.** Thumbs and screen readers both get confused.

## Exercise

Tapping an emoji waits for the server before it changes. Make it change at once, and go back if the server says no. What
should happen if you tap three times quickly?
