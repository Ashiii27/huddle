# 11. Comments and nudges

## Talking without a chat

Chat stays on WhatsApp, but "can we do 8 instead?" gets lost there. So comments always belong to *a thing*. There's no
general place to type, which means it can't slowly turn into a chat. See
[ADR 0007](../adr/0007-comments-and-nudges.md).

## One table, two kinds of parent

A comment is on a plan or an expense. There are two ways to store that:

| | How | Problem |
| --- | --- | --- |
| A | `target_type = 'plan'`, `target_id = …` | The database can't check that the id exists |
| B | A `plan_id` column and an `expense_id` column, exactly one filled | A new column for each new kind |

We chose B. Real foreign keys mean a comment can never point at nothing. (Posts became a third column later. See
[chapter 14](14-spaces.md).)

<!-- from: supabase/migrations/20261228000000_comments_and_nudges.sql -->
```sql
  check (num_nonnulls(plan_id, expense_id) = 1),
```

## Deleting, two ways

Deleting an expense keeps everything, because money needs a trail. Deleting a comment **wipes the words**:

<!-- from: supabase/migrations/20261228000000_comments_and_nudges.sql -->
```sql
  check ((body is null) = (deleted_at is not null)),
```

The empty row stays, so replies still have something above them. The same word, "delete", needed two designs, because
people expect different things from it.

## The functions

[`20261228000000_comments_and_nudges.sql`](../../supabase/migrations/20261228000000_comments_and_nudges.sql)

- **`add_comment`** finds the plan or expense, checks you belong, and checks that a reply is to a top-level comment on
  the *same* thing. That's what keeps replies one level deep.
- **`delete_comment`** is for the author or the group's owner.
- **`nudge_about_plan`** lets anyone remind someone who hasn't answered.
- **`nudge_to_pay`** lets someone who's owed remind someone who owes.

## Limits belong in the database

A nudge is only polite if it's rare. Hiding the button after one tap isn't a limit, because anyone can call the API
themselves. So the function checks:

<!-- from: supabase/migrations/20261228000000_comments_and_nudges.sql -->
```sql
    select 1 from public.nudges n where n.plan_id = pid and n.to_user = who and n.created_at > now() - interval '1 day'
```

It locks the person's membership first, so two friends nudging at the same instant take turns and only one gets
through. The greyed-out button is only there to be friendly.

Who can *see* a nudge matters too. About a plan, the whole group can. About money, only the two people:

<!-- from: supabase/migrations/20261228000000_comments_and_nudges.sql -->
```sql
create policy nudges_select on public.nudges for select to authenticated
  using (public.is_member(group_id) and (plan_id is not null or (select auth.uid()) in (from_user, to_user)));
```

## The app's side

[`comments.ts`](../../src/lib/comments.ts):
- **`loadComments`** loads one thing's comments, and **`loadRecentComments`** the group's newest for Home.
- **`shorten`** cuts a long text for a one-line mention.
- **`toThreads`** groups replies under their comment, and drops a deleted one once it has no replies.
- **`addComment`** and **`deleteComment`** call the database.

[`nudges.ts`](../../src/lib/nudges.ts):
- **`loadNudges`** gets the last week's.
- **`nudgedAboutPlan`** and **`nudgedToPay`** ask "already done today?".
- **`askingMeToPay`** lists who's waiting, and leaves out anyone you've paid since. A reminder that stays after you've
  paid is just annoying.
- **`nudgeAboutPlan`** and **`nudgeToPay`** send one.

[`comments.tsx`](../../src/components/comments.tsx) has **`Comments`** (with **`send`**), **`CommentRow`** (with
**`remove`**) and **`TextAction`**, from `form.tsx`, for the small Reply and Delete buttons.
[`nudge-button.tsx`](../../src/components/nudge-button.tsx) has **`NudgeButton`**. It reloads even when the nudge is
*refused*, because that usually means someone else got there first.

Comments sit on the desk, not on paper. They're people talking about the slip, not another slip.

## Exercise

"Once a day" here means 24 hours, not "since midnight". Write down one advantage of each.
