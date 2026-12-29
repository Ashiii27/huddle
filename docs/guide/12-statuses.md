# 12. Who's around

## Two ideas become one

The roadmap had "who's around" (I'm free, up for chai) and "mood". Both answer *what's up with you right now?* Building
both meant two cards, two sets of rules, and two things for people to keep up to date. One status with a `joinable`
flag does the job. See [ADR 0008](../adr/0008-one-status-that-expires.md).

**Lesson:** before building two features, check whether they're one feature with a switch.

## Data that expires

A forgotten "I'm free" from Tuesday is worse than nothing. So every status has an end, and the read policy checks it:

<!-- from: supabase/migrations/20261228010000_statuses.sql -->
```sql
create policy statuses_select on public.statuses for select to authenticated
  using (public.is_member(group_id) and ends_at > now());
```

The moment it ends, it's invisible to everyone, even to someone calling the API by hand. No timer has to run. The old
row is removed the next time anyone in the group sets a status:

<!-- from: supabase/migrations/20261228010000_statuses.sql -->
```sql
  delete from public.statuses s where s.group_id = gid and (s.user_id = auth.uid() or s.ends_at <= now());
```

This is **lazy cleanup**: tidy up when you're there anyway.

## Policies can lean on each other

<!-- from: supabase/migrations/20261228010000_statuses.sql -->
```sql
create policy status_joins_select on public.status_joins for select to authenticated
  using (public.is_member(group_id) and exists (select 1 from public.statuses s where s.id = status_id));
```

The query inside this policy is itself filtered by the policy on `statuses`. So when a status expires, the list of who
joined it disappears too, without repeating the rule.

## The functions

- **`set_status`** deletes your old one and adds the new one. No history is kept, on purpose.
- **`clear_status`** removes yours.
- **`join_status`** says "I'm in", or takes it back. Doing either twice does no harm.

## The app's side

[`statuses.ts`](../../src/lib/statuses.ts):
- **`loadGroupStatuses`** loads people and statuses together.
- **`sortStatuses`** separates yours from your friends', and drops any that ended while the screen was open.
- **`untilText`** says "until 9:30 pm", adding "tomorrow" when needed. Without it, a mood lasting until tomorrow evening
  looked like it was about to end.
- **`joinedText`** writes "You and Dev are in". Small words like these are most of what makes an app feel friendly.
- **`setInvite`** and **`setMood`** both use the private **`setStatus`**, with 3 hours or 24. **`clearStatus`** and
  **`joinStatus`** call the database.

[`whos-around.tsx`](../../src/components/whos-around.tsx):
- **`WhosAround`** is the section on Home and Hangout. Every button goes through the `run` helper described in
  [the next chapter](13-polls.md), so each one is a single line.
- **`StatusSlip`** is one person. If you can join in, it's a green slip. A mood is only worth a look, so it's a line on the desk.
- **`FriendSlip`** is a friend's status with "I'm in" on it. Your tick and your name show at once, before the server has answered, so
  you can say yes to two friends in a row.
- **`PresetButton`** tells everyone you're free in one tap.
- **`FaceStrip`** and **`MoodPicker`** are only on Hangout, at the very top. The strip shows *everyone*, with a ring around whoever
  you can join. Before the redesign the first thing there was a form. A place for friends should open with friends.

[`hangout.tsx`](../../src/app/(tabs)/hangout.tsx) puts them on the tab.

## Exercise

Add a preset, "🍿 Movie night?". How many files did you change? That number is a decent measure of a design.
