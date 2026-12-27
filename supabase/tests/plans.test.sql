-- pgTAP: hangout plans. Creating, answering, deadlines, confirming, cancelling, cross-group isolation.
-- Run with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(38);

-- Alice owns group A with Carol and Dev. Erin left it. Bob owns group B.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@example.test'),
  ('00000000-0000-0000-0000-00000000000c', 'carol@example.test'),
  ('00000000-0000-0000-0000-00000000000d', 'dev@example.test'),
  ('00000000-0000-0000-0000-00000000000e', 'erin@example.test');
insert into public.groups (id, name, created_by) values
  ('60000000-0000-0000-0000-00000000000a', 'Alice crew', '00000000-0000-0000-0000-00000000000a'),
  ('60000000-0000-0000-0000-00000000000b', 'Bob crew',   '00000000-0000-0000-0000-00000000000b');
insert into public.memberships (group_id, user_id, left_at) values
  ('60000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c', null),
  ('60000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000d', null),
  ('60000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000e', now());

create temp table ids (label text primary key, id uuid);
grant all on ids to authenticated;
create function pg_temp.id(l text) returns uuid language sql as $$ select id from ids where label = l $$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
insert into ids select 'bob', public.create_plan('60000000-0000-0000-0000-00000000000b', 'Bob solo', array[now() + interval '1 day']);
insert into ids select 'bob time', id from public.plan_options;

-- Carol makes a plan.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select lives_ok(
  $$ insert into ids select 'dinner', public.create_plan('60000000-0000-0000-0000-00000000000a', '  Dinner ',
       array[now() + interval '2 days', now() + interval '3 days'], array[' Toit ', 'Truffles'], now() + interval '1 day') $$,
  'A member can make a plan');
insert into ids select case when starts_at < now() + interval '60 hours' then 'day 2' when starts_at is not null then 'day 3' else place end, id
  from public.plan_options where plan_id = pg_temp.id('dinner');
select results_eq($$ select title, created_by from public.plans $$,
  $$ values ('Dinner'::text, '00000000-0000-0000-0000-00000000000c'::uuid) $$, 'It is trimmed and recorded under them');
select is((select count(*)::int from public.plan_options), 4, 'It has its times and places');

-- Bad plans.
select throws_ok($$ select public.create_plan('60000000-0000-0000-0000-00000000000a', 'x', array[]::timestamptz[]) $$,
  '22023', null, 'A plan needs a time');
select throws_ok($$ select public.create_plan('60000000-0000-0000-0000-00000000000a', 'x', null) $$,
  '22023', null, 'Missing times are refused');
select throws_ok($$ select public.create_plan('60000000-0000-0000-0000-00000000000a', 'x', array[now() - interval '1 hour']) $$,
  '22023', null, 'Past times are refused');
select throws_ok(
  $$ select public.create_plan('60000000-0000-0000-0000-00000000000a', 'x', (select array_agg(now() + n * interval '1 day') from generate_series(1, 11) n)) $$,
  '22023', null, 'Too many times are refused');
select throws_ok($$ select public.create_plan('60000000-0000-0000-0000-00000000000a', '  ', array[now() + interval '1 day']) $$,
  '23514', null, 'A blank title is refused');
select throws_ok($$ select public.create_plan('60000000-0000-0000-0000-00000000000a', 'x', array[now() + interval '1 day'], array['Toit', 'toit ']) $$,
  '23505', null, 'The same place twice is refused');
select throws_ok($$ select public.create_plan('60000000-0000-0000-0000-00000000000a', 'x', array[now() + interval '1 day'], array[null]::text[]) $$,
  '23514', null, 'An empty place is refused');
select throws_ok($$ select public.create_plan('60000000-0000-0000-0000-00000000000a', 'x', array[now() + interval '1 day'], '{}', now() + interval '2 days') $$,
  '22023', null, 'Voting must close before the first time');
select is((select count(*)::int from public.plans), 1, 'Refused plans leave nothing behind');

-- Answering.
select lives_ok($$ select public.answer_plan(pg_temp.id('dinner'), array[pg_temp.id('day 2'), pg_temp.id('Toit')]) $$, 'A member can answer');
select lives_ok($$ select public.answer_plan(pg_temp.id('dinner'), array[pg_temp.id('day 3'), pg_temp.id('day 3')]) $$, 'They can change it');
select results_eq($$ select option_id from public.plan_votes $$, $$ select pg_temp.id('day 3') $$, 'A new answer replaces the old one');
select throws_ok($$ select public.answer_plan(pg_temp.id('dinner'), array[pg_temp.id('bob time')]) $$,
  '22023', null, 'An option from another plan is refused');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated"}';
select lives_ok($$ select public.answer_plan(pg_temp.id('dinner'), '{}') $$, 'Nothing works is an answer too');
select is((select count(*)::int from public.plan_answers), 2, 'Both answers are counted');

-- The table API is read-only.
select throws_ok($$ insert into public.plan_votes values (pg_temp.id('day 2'), '60000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c') $$,
  '42501', null, 'Nobody can vote as someone else');
select throws_ok($$ update public.plans set title = 'x' $$, '42501', null, 'Plans cannot be edited directly');
select throws_ok($$ delete from public.plan_options $$, '42501', null, 'Options cannot be deleted directly');
select throws_ok($$ delete from public.plan_answers $$, '42501', null, 'Answers cannot be deleted directly');

-- Confirming and cancelling: Dev is neither the maker nor the owner.
select throws_ok($$ select public.confirm_plan(pg_temp.id('dinner'), pg_temp.id('day 3')) $$, '42501', null, 'Other members cannot confirm');
select throws_ok($$ select public.cancel_plan(pg_temp.id('dinner')) $$, '42501', null, 'Other members cannot cancel');

-- Cross-group: Bob against group A.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is((select count(*)::int from public.plans where group_id = '60000000-0000-0000-0000-00000000000a')
  + (select count(*)::int from public.plan_options where group_id = '60000000-0000-0000-0000-00000000000a')
  + (select count(*)::int from public.plan_answers) + (select count(*)::int from public.plan_votes), 0,
  'Bob cannot read group A''s plans, options, answers or votes');
select throws_ok($$ select public.create_plan('60000000-0000-0000-0000-00000000000a', 'x', array[now() + interval '1 day']) $$,
  '42501', null, 'Bob cannot make a plan in group A');
select throws_ok($$ select public.answer_plan(pg_temp.id('dinner'), '{}') $$, 'P0002', null, 'Bob cannot answer group A''s plan');
select throws_ok($$ select public.confirm_plan(pg_temp.id('dinner'), pg_temp.id('day 3')) $$, 'P0002', null, 'Bob cannot confirm it');
select throws_ok($$ select public.cancel_plan(pg_temp.id('dinner')) $$, 'P0002', null, 'Bob cannot cancel it');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000e","role":"authenticated"}';
select is((select count(*)::int from public.plans), 0, 'A former member cannot read plans');

-- After the deadline: no more answers, but it can still be confirmed.
reset role;
update public.plans set votes_close_at = now() - interval '1 minute' where id = pg_temp.id('dinner');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select throws_ok($$ select public.answer_plan(pg_temp.id('dinner'), '{}') $$, '22023', 'voting has closed', 'Late answers are refused');
select throws_ok($$ select public.confirm_plan(pg_temp.id('dinner'), pg_temp.id('Toit')) $$, '22023', null, 'A place is not a time');
select throws_ok($$ select public.confirm_plan(pg_temp.id('dinner'), pg_temp.id('day 3'), pg_temp.id('day 2')) $$, '22023', null, 'A time is not a place');
select lives_ok($$ select public.confirm_plan(pg_temp.id('dinner'), pg_temp.id('day 3'), pg_temp.id('Toit')) $$, 'The maker can confirm');
select throws_ok($$ select public.confirm_plan(pg_temp.id('dinner'), pg_temp.id('day 2')) $$, '22023', null, 'It cannot be confirmed twice');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select lives_ok($$ select public.cancel_plan(pg_temp.id('dinner')) $$, 'The group owner can cancel');
select isnt((select cancelled_at from public.plans), null, 'The cancelled plan is kept');
reset role;
select lives_ok($$ delete from public.groups where id = '60000000-0000-0000-0000-00000000000a' $$, 'Deleting a group removes its plans');

select * from finish();
rollback;
