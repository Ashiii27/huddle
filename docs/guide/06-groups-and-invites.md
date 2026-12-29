# 6. Groups and invites

## Creating a group

`createGroup` in [`welcome.tsx`](../../src/app/welcome.tsx) inserts one row. The database does the rest with `handle_new_group`, a
**trigger**, which is code that runs by itself after something happens:

<!-- from: supabase/migrations/20261219000000_init_groups.sql -->
```sql
create or replace function public.handle_new_group()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.memberships (group_id, user_id, role) values (new.id, new.created_by, 'owner');
  return new;
end;
$$;
```

Why not add the owner from the app? Because the app could crash between the two steps and leave a group nobody
owns. In a trigger, both happen or neither does.

**A bug the tests caught:** creating a group failed at first. The app asks for the new row back, and Postgres
checks "may you see this?" *before* the trigger has made you a member. So the read policy also allows
`created_by = auth.uid()`.

[`group-identity.tsx`](../../src/components/group-identity.tsx) has **`GroupBadge`**, **`GroupButton`** (the way in from Home and Hangout), **`EmojiPicker`** and
**`ColorPicker`**.

## What makes a link safe

An invite link is a key to someone's private group. The design is in
[ADR 0002](../adr/0002-invites-as-database-functions.md), and the code is in
[`20261219010000_invite_redemption.sql`](../../supabase/migrations/20261219010000_invite_redemption.sql).

| Threat | Defence |
| --- | --- |
| Guessing a code | 128 random bits. There are more codes than grains of sand |
| Guessing anyway | 10 wrong tries an hour, then you're locked out |
| The database leaking | Only a *hash* is stored, and a hash can't be turned back into a code |
| A link shared too widely | It expires in 7 days, works 10 times, and can be cancelled |

## The database functions

- **`base32_encode`** turns 16 random bytes into 26 letters and digits that are safe in a link. It collects bits
  in a `buffer` and takes them out five at a time, because 5 bits make one of 32 characters.
- **`invite_code_hash`** tidies what people paste (spaces, dashes, lower case) and hashes it. The same tidying
  happens when creating and checking, so they always agree.
- **`invite_rate_limited`** counts your wrong guesses in the last hour.
- **`create_invite`** is for owners. It returns the plain code **once**. After that only the hash exists, which is
  why the app says "a link is only shown once".
- **`lookup_invite`** is shared by the next two. It returns a status: `ok`, `invalid`, `expired`, `revoked`,
  `full` or `rate_limited`.
- **`preview_invite`** shows a stranger the group's name and size, and only with a valid code.
- **`redeem_invite`** adds you to the group.

Look at how `redeem_invite` handles coming back after leaving:

<!-- from: supabase/migrations/20261219010000_invite_redemption.sql -->
```sql
  insert into public.memberships as m (group_id, user_id, role)
  values (found.group_id, uid, 'member')
  on conflict on constraint memberships_pkey
    do update set left_at = null, role = 'member', joined_at = now();
```

`on conflict` means "if that row exists already, update it". You always return as a plain member, even if you
used to be the owner.

It also calls `lookup_invite` with `for_update`, which **locks** the invite. If two people take the last seat in
the same instant, one waits, sees it's full, and is told so.

## The app's side

[`src/lib/invites.ts`](../../src/lib/invites.ts):

- **`inviteUrl`** builds the link.
- **`parseInviteCode`** accepts whatever a friend pastes: a full link, a bare code, or one with odd spacing. It
  returns the clean code or `null`. *Be generous in what you accept.*
- **`inviteStatusMessage`** turns each status into a helpful sentence.

[`join.tsx`](../../src/app/join.tsx) previews the group, then **`join`** redeems the code. It's the first thing a new friend sees, so
it's **`Invitation`**, in [`invitation.tsx`](../../src/components/invitation.tsx): the group's own card, solid in *their* colour, with their
emoji and name. A sign-up form says "register". This says "they want you here". [`welcome.tsx`](../../src/app/welcome.tsx) shows the
same card while you make a group, so you see what your friends will get.

If the connection drops, `join.tsx` says it couldn't open the invite, and not that the invite is bad. **Don't blame the link for
the network.**

[`group.tsx`](../../src/app/group.tsx) lists members and holds the owner's tools: **`createInvite`**,
**`shareLink`**, **`revoke`** and **`leave`**. `leave` asks you to tap twice. That's our pattern for anything hard to
undo: no pop-up, the button just changes to "Tap again to…". The members have [their own card](15-nicknames.md).
**`loadInvites`** gets the links that still work, for the owner only.

[`setup.tsx`](../../src/app/setup.tsx) is the name step, and its **`save`** writes your profile.

## Exercise

`create_invite` limits `valid_days` to 30, but where is `max_uses` limited? Find it. Which of the two gives a
nicer error message?
