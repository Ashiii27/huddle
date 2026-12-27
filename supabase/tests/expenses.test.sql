-- pgTAP: shared expenses. Totals, membership rules, deletion, balances, cross-group isolation.
-- Run with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(29);

-- Alice owns group A with Carol and Dev. Bob owns group B. Erin used to be in group A.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@example.test'),
  ('00000000-0000-0000-0000-00000000000c', 'carol@example.test'),
  ('00000000-0000-0000-0000-00000000000d', 'dev@example.test'),
  ('00000000-0000-0000-0000-00000000000e', 'erin@example.test');
insert into public.groups (id, name, created_by) values
  ('40000000-0000-0000-0000-00000000000a', 'Alice crew', '00000000-0000-0000-0000-00000000000a'),
  ('40000000-0000-0000-0000-00000000000b', 'Bob crew',   '00000000-0000-0000-0000-00000000000b');
insert into public.memberships (group_id, user_id, left_at) values
  ('40000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c', null),
  ('40000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000d', null),
  ('40000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000e', now());

create temp table ids (label text primary key, id uuid);
grant all on ids to authenticated;

-- Bob records an expense in his own group.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
insert into ids select 'bob', public.create_expense('40000000-0000-0000-0000-00000000000b', 'Bob solo', 700,
  '00000000-0000-0000-0000-00000000000b', '[{"user_id":"00000000-0000-0000-0000-00000000000b","share_paise":700}]');

-- Carol adds an expense that Alice paid for, split three ways with an odd paisa.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select lives_ok(
  $$ insert into ids select 'dinner', public.create_expense('40000000-0000-0000-0000-00000000000a', '  Dinner ', 1000,
       '00000000-0000-0000-0000-00000000000a',
       '[{"user_id":"00000000-0000-0000-0000-00000000000a","share_paise":334},
         {"user_id":"00000000-0000-0000-0000-00000000000c","share_paise":333},
         {"user_id":"00000000-0000-0000-0000-00000000000d","share_paise":333}]') $$,
  'A member can add an expense someone else paid for');
select results_eq(
  $$ select description, amount_paise, created_by from public.expenses $$,
  $$ values ('Dinner'::text, 1000::bigint, '00000000-0000-0000-0000-00000000000c'::uuid) $$,
  'Members see it, trimmed, recorded under whoever added it');
select results_eq(
  $$ select user_id, net_paise from public.group_balances order by user_id $$,
  $$ values ('00000000-0000-0000-0000-00000000000a'::uuid, 666::bigint),
            ('00000000-0000-0000-0000-00000000000c'::uuid, -333::bigint),
            ('00000000-0000-0000-0000-00000000000d'::uuid, -333::bigint),
            ('00000000-0000-0000-0000-00000000000e'::uuid, 0::bigint) $$,
  'Balances: the payer is owed, the others owe');
select is((select sum(net_paise)::bigint from public.group_balances), 0::bigint, 'Balances sum to zero');

-- Bad input.
select throws_ok(
  $$ select public.create_expense('40000000-0000-0000-0000-00000000000a', 'Short', 1000,
       '00000000-0000-0000-0000-00000000000c', '[{"user_id":"00000000-0000-0000-0000-00000000000c","share_paise":999}]') $$,
  '22023', 'shares must add up to the total', 'Shares that miss the total are refused');
select throws_ok(
  $$ select public.create_expense('40000000-0000-0000-0000-00000000000a', 'Negative', 100,
       '00000000-0000-0000-0000-00000000000c',
       '[{"user_id":"00000000-0000-0000-0000-00000000000c","share_paise":200},
         {"user_id":"00000000-0000-0000-0000-00000000000d","share_paise":-100}]') $$,
  '23514', null, 'Negative shares are refused');
select throws_ok(
  $$ select public.create_expense('40000000-0000-0000-0000-00000000000a', 'Fraction', 100,
       '00000000-0000-0000-0000-00000000000c', '[{"user_id":"00000000-0000-0000-0000-00000000000c","share_paise":100.4}]') $$,
  '22P02', null, 'Fractional paise are refused');
select throws_ok(
  $$ select public.create_expense('40000000-0000-0000-0000-00000000000a', 'Twice', 200,
       '00000000-0000-0000-0000-00000000000c',
       '[{"user_id":"00000000-0000-0000-0000-00000000000c","share_paise":100},
         {"user_id":"00000000-0000-0000-0000-00000000000c","share_paise":100}]') $$,
  '23505', null, 'The same person cannot be listed twice');
select throws_ok(
  $$ select public.create_expense('40000000-0000-0000-0000-00000000000a', 'Nobody', 100,
       '00000000-0000-0000-0000-00000000000c', '[]') $$,
  '22023', null, 'An expense needs at least one person');
select throws_ok(
  $$ select public.create_expense('40000000-0000-0000-0000-00000000000a', 'Too big', 1000000001,
       '00000000-0000-0000-0000-00000000000c',
       '[{"user_id":"00000000-0000-0000-0000-00000000000c","share_paise":1000000001}]') $$,
  '23514', null, 'Amounts over the cap are refused');
select throws_ok(
  $$ select public.create_expense('40000000-0000-0000-0000-00000000000a', '   ', 100,
       '00000000-0000-0000-0000-00000000000c', '[{"user_id":"00000000-0000-0000-0000-00000000000c","share_paise":100}]') $$,
  '23514', null, 'A blank description is refused');

-- Only current members can be on an expense.
select throws_ok(
  $$ select public.create_expense('40000000-0000-0000-0000-00000000000a', 'Outsider share', 100,
       '00000000-0000-0000-0000-00000000000c', '[{"user_id":"00000000-0000-0000-0000-00000000000b","share_paise":100}]') $$,
  '22023', 'everyone on an expense must be a current member', 'An outsider cannot be given a share');
select throws_ok(
  $$ select public.create_expense('40000000-0000-0000-0000-00000000000a', 'Outsider payer', 100,
       '00000000-0000-0000-0000-00000000000b', '[{"user_id":"00000000-0000-0000-0000-00000000000c","share_paise":100}]') $$,
  '22023', 'everyone on an expense must be a current member', 'An outsider cannot be the payer');
select throws_ok(
  $$ select public.create_expense('40000000-0000-0000-0000-00000000000a', 'Former member', 100,
       '00000000-0000-0000-0000-00000000000c', '[{"user_id":"00000000-0000-0000-0000-00000000000e","share_paise":100}]') $$,
  '22023', 'everyone on an expense must be a current member', 'A former member cannot be given a share');
select is((select count(*)::int from public.expenses), 1, 'Refused expenses leave nothing behind');

-- The table API is read-only.
select throws_ok(
  $$ insert into public.expenses (group_id, description, amount_paise, paid_by, created_by) values
       ('40000000-0000-0000-0000-00000000000a', 'Direct', 100, '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c') $$,
  '42501', null, 'Members cannot insert expenses directly');
select throws_ok($$ update public.expenses set amount_paise = 1 $$, '42501', null, 'Members cannot edit expenses directly');
select throws_ok($$ update public.expense_shares set share_paise = 1 $$, '42501', null, 'Members cannot edit shares directly');
select throws_ok($$ delete from public.expense_shares $$, '42501', null, 'Members cannot delete shares directly');

-- Cross-group: Bob against group A.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is((select count(*)::int from public.expenses where group_id = '40000000-0000-0000-0000-00000000000a'), 0,
  'Bob cannot read group A''s expenses');
select is((select count(*)::int from public.expense_shares where group_id = '40000000-0000-0000-0000-00000000000a'), 0,
  'Bob cannot read group A''s shares');
select is((select count(*)::int from public.group_balances where group_id = '40000000-0000-0000-0000-00000000000a'), 0,
  'Bob cannot read group A''s balances');
select throws_ok(
  $$ select public.create_expense('40000000-0000-0000-0000-00000000000a', 'Intruder', 100,
       '00000000-0000-0000-0000-00000000000a', '[{"user_id":"00000000-0000-0000-0000-00000000000a","share_paise":100}]') $$,
  '42501', null, 'Bob cannot add an expense to group A');
select throws_ok(
  $$ select public.delete_expense((select id from ids where label = 'dinner')) $$,
  'P0002', null, 'Bob cannot delete group A''s expense, or learn that it exists');

-- A former member loses access.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000e","role":"authenticated"}';
select is((select count(*)::int from public.expenses), 0, 'A former member cannot read expenses');

-- Deleting: not any member, but the owner may, and the record stays.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated"}';
select throws_ok(
  $$ select public.delete_expense((select id from ids where label = 'dinner')) $$,
  '42501', null, 'A member cannot delete an expense someone else added');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select lives_ok(
  $$ select public.delete_expense((select id from ids where label = 'dinner')) $$, 'The group owner can delete it');
select is((select count(*)::int from public.group_balances where net_paise <> 0), 0, 'A deleted expense no longer counts');
select results_eq(
  $$ select deleted_by, deleted_at is not null from public.expenses $$,
  $$ values ('00000000-0000-0000-0000-00000000000a'::uuid, true) $$,
  'The record stays, with who deleted it');

select * from finish();
rollback;
