-- pgTAP: ending a membership is one-way. Coming back needs a fresh invite.
-- Run with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'owner@example.test'),
  ('00000000-0000-0000-0000-0000000000b2', 'removed@example.test'),
  ('00000000-0000-0000-0000-0000000000c3', 'leaver@example.test');
insert into public.groups (id, name, created_by) values
  ('30000000-0000-0000-0000-0000000000a1', 'Owner crew', '00000000-0000-0000-0000-0000000000a1');
insert into public.memberships (group_id, user_id) values
  ('30000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b2'),
  ('30000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000c3');

create temp table codes (code text);
grant all on codes to authenticated;

-- The owner removes one member; the other leaves.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
insert into codes select code from public.create_invite('30000000-0000-0000-0000-0000000000a1');
select lives_ok(
  $$ update public.memberships set left_at = now() where user_id = '00000000-0000-0000-0000-0000000000b2' $$,
  'An owner can remove a member');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c3","role":"authenticated"}';
select lives_ok(
  $$ update public.memberships set left_at = now() where user_id = '00000000-0000-0000-0000-0000000000c3' $$,
  'A member can leave');

-- The removed member tries to undo it. An UPDATE that reads no columns skips the SELECT
-- policy, so the row being invisible to them is not protection enough.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}';
update public.memberships set left_at = null;
select is(public.is_member('30000000-0000-0000-0000-0000000000a1'), false,
  'A removed member cannot clear left_at to rejoin');

-- Owners can't pull people back in without their consent either.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
update public.memberships set left_at = null where user_id = '00000000-0000-0000-0000-0000000000c3';
select is((select count(*)::int from public.memberships where left_at is null), 1,
  'An owner cannot re-add someone who left');

-- A valid invite still works.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c3","role":"authenticated"}';
select is((select status from public.redeem_invite((select code from codes))), 'ok', 'Someone who left can redeem a new invite');
select is(public.is_member('30000000-0000-0000-0000-0000000000a1'), true, 'Redeeming makes them a member again');

select * from finish();
rollback;
