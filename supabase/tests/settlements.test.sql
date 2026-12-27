-- pgTAP: settling up. Who may record and undo, amount limits, balances, cross-group isolation.
-- Run with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(28);

-- Alice owns group A with Carol and Dev. Erin left it owing money. Bob owns group B.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@example.test'),
  ('00000000-0000-0000-0000-00000000000c', 'carol@example.test'),
  ('00000000-0000-0000-0000-00000000000d', 'dev@example.test'),
  ('00000000-0000-0000-0000-00000000000e', 'erin@example.test');
insert into public.groups (id, name, created_by) values
  ('50000000-0000-0000-0000-00000000000a', 'Alice crew', '00000000-0000-0000-0000-00000000000a'),
  ('50000000-0000-0000-0000-00000000000b', 'Bob crew',   '00000000-0000-0000-0000-00000000000b');
insert into public.memberships (group_id, user_id) values
  ('50000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c'),
  ('50000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000d'),
  ('50000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000e');

create temp table ids (label text primary key, id uuid);
grant all on ids to authenticated;

-- Alice paid 1000. Carol owes 500, Dev 300, Erin 200. Then Erin leaves.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into ids select 'trip', public.create_expense('50000000-0000-0000-0000-00000000000a', 'Trip', 1000,
  '00000000-0000-0000-0000-00000000000a',
  '[{"user_id":"00000000-0000-0000-0000-00000000000c","share_paise":500},
    {"user_id":"00000000-0000-0000-0000-00000000000d","share_paise":300},
    {"user_id":"00000000-0000-0000-0000-00000000000e","share_paise":200}]');
update public.memberships set left_at = now() where user_id = '00000000-0000-0000-0000-00000000000e';

-- Limits, as Carol.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select throws_ok(
  $$ select public.create_settlement('50000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000a', 501, 'upi') $$,
  '22023', null, 'Nobody can pay more than they owe');
select throws_ok(
  $$ select public.create_settlement('50000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000d', 100, 'upi') $$,
  '22023', null, 'Someone who is owed nothing cannot be paid');
select throws_ok(
  $$ select public.create_settlement('50000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000a', 0, 'upi') $$,
  '23514', null, 'A zero payment is refused');
select throws_ok(
  $$ select public.create_settlement('50000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000a', -500, 'upi') $$,
  '23514', null, 'A negative payment is refused');
select throws_ok(
  $$ select public.create_settlement('50000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000a', null, 'upi') $$,
  '23502', null, 'A payment needs an amount');
select throws_ok(
  $$ select public.create_settlement('50000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000a', 500, 'iou') $$,
  '23514', null, 'Only UPI and cash are accepted');
select throws_ok(
  $$ select public.create_settlement('50000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000d', '00000000-0000-0000-0000-00000000000a', 300, 'cash') $$,
  '42501', null, 'Carol cannot record a payment between two other people');
select throws_ok(
  $$ select public.create_settlement('50000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c', null, 500, 'cash') $$,
  '42501', null, 'Both people must be named');
select is((select count(*)::int from public.settlements), 0, 'Refused payments leave nothing behind');

-- Paying.
select lives_ok(
  $$ insert into ids select 'carol', public.create_settlement('50000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000a', 500, 'upi') $$,
  'The payer can record a payment');
select results_eq(
  $$ select user_id, net_paise from public.group_balances order by user_id $$,
  $$ values ('00000000-0000-0000-0000-00000000000a'::uuid, 500::bigint),
            ('00000000-0000-0000-0000-00000000000c'::uuid, 0::bigint),
            ('00000000-0000-0000-0000-00000000000d'::uuid, -300::bigint),
            ('00000000-0000-0000-0000-00000000000e'::uuid, -200::bigint) $$,
  'The payment moves both balances');
select throws_ok(
  $$ select public.create_settlement('50000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000a', 500, 'upi') $$,
  '22023', null, 'Recording the same payment twice is refused');

-- The receiver can record one too, including for someone who has left.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select lives_ok(
  $$ select public.create_settlement('50000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000e', '00000000-0000-0000-0000-00000000000a', 200, 'cash') $$,
  'The receiver can record a payment from someone who left');
select is((select sum(net_paise)::bigint from public.group_balances), 0::bigint, 'Balances still sum to zero');

-- The table API is read-only.
select throws_ok(
  $$ insert into public.settlements (group_id, paid_by, paid_to, amount_paise, method, created_by) values
       ('50000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000d', '00000000-0000-0000-0000-00000000000a', 1, 'cash', '00000000-0000-0000-0000-00000000000a') $$,
  '42501', null, 'Members cannot insert payments directly');
select throws_ok($$ update public.settlements set amount_paise = 1 $$, '42501', null, 'Members cannot edit payments directly');
select throws_ok($$ delete from public.settlements $$, '42501', null, 'Members cannot delete payments directly');

-- Undoing.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated"}';
select is((select count(*)::int from public.settlements), 2, 'Everyone in the group sees the payments');
select throws_ok(
  $$ select public.undo_settlement((select id from ids where label = 'carol')) $$,
  '42501', null, 'Someone else in the group cannot undo it');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select lives_ok($$ select public.undo_settlement((select id from ids where label = 'carol')) $$, 'The receiver can undo it');
select is((select net_paise from public.group_balances where user_id = '00000000-0000-0000-0000-00000000000c'), -500::bigint,
  'The debt comes back');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select lives_ok($$ select public.undo_settlement((select id from ids where label = 'carol')) $$, 'Undoing again does nothing');
select is((select deleted_by from public.settlements where id = (select id from ids where label = 'carol')),
  '00000000-0000-0000-0000-00000000000a'::uuid, 'The record stays, with who undid it first');

-- Cross-group: Bob against group A.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is((select count(*)::int from public.settlements), 0, 'Bob cannot read group A''s payments');
select throws_ok(
  $$ select public.create_settlement('50000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000a', 100, 'cash') $$,
  '42501', null, 'Bob cannot record a payment in group A');
select throws_ok(
  $$ select public.undo_settlement((select id from ids where label = 'carol')) $$,
  'P0002', null, 'Bob cannot undo group A''s payment, or learn that it exists');

-- A former member loses access, even to payments they were part of.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000e","role":"authenticated"}';
select is((select count(*)::int from public.settlements), 0, 'A former member cannot read payments');
select throws_ok(
  $$ select public.create_settlement('50000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000e', '00000000-0000-0000-0000-00000000000a', 100, 'cash') $$,
  '42501', null, 'A former member cannot record payments');

select * from finish();
rollback;
