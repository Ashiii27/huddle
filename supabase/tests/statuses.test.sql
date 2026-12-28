-- pgTAP: statuses. Setting, replacing, expiring, joining, cross-group isolation.
-- Run with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(31);

-- Alice owns group A with Carol. Erin left it. Bob owns group B.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@example.test'),
  ('00000000-0000-0000-0000-00000000000c', 'carol@example.test'),
  ('00000000-0000-0000-0000-00000000000e', 'erin@example.test');
insert into public.groups (id, name, created_by) values
  ('60000000-0000-0000-0000-00000000000a', 'Alice crew', '00000000-0000-0000-0000-00000000000a'),
  ('60000000-0000-0000-0000-00000000000b', 'Bob crew',   '00000000-0000-0000-0000-00000000000b');
insert into public.memberships (group_id, user_id, left_at) values
  ('60000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c', null),
  ('60000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000e', now());

create temp table ids (label text primary key, id uuid);
grant all on ids to authenticated;
create function pg_temp.id(l text) returns uuid language sql as $$ select id from ids where label = l $$;

-- Carol sets a mood, then something to join.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select lives_ok($$ select public.set_status('60000000-0000-0000-0000-00000000000a', '😴', '  ', false, 24) $$, 'A member can set a mood');
select results_eq($$ select words, joinable, user_id from public.statuses $$,
  $$ values (null::text, false, '00000000-0000-0000-0000-00000000000c'::uuid) $$, 'Blank words are left out, and it is theirs');
insert into ids select 'mood', id from public.statuses;
select throws_ok($$ select public.set_status('60000000-0000-0000-0000-00000000000a', '☕', 'x', true, 0) $$, '22023', null, 'It cannot last no time');
select throws_ok($$ select public.set_status('60000000-0000-0000-0000-00000000000a', '☕', 'x', true, 25) $$, '22023', null, 'Or more than a day');
select throws_ok($$ select public.set_status('60000000-0000-0000-0000-00000000000a', '☕', 'x', true, null) $$, '22023', null, 'Or forever');
select throws_ok($$ select public.set_status('60000000-0000-0000-0000-00000000000a', ' ', 'x', true, 3) $$, '23514', null, 'It needs an emoji');
select throws_ok($$ select public.set_status('60000000-0000-0000-0000-00000000000a', '☕', repeat('x', 61), true, 3) $$, '23514', null, 'Long words are refused');
select is((select id from public.statuses), pg_temp.id('mood'), 'A refused status leaves the old one alone');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select throws_ok($$ select public.join_status(pg_temp.id('mood'), true) $$, '22023', null, 'A mood cannot be joined');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select lives_ok($$ select public.set_status('60000000-0000-0000-0000-00000000000a', '☕', ' Up for chai ', true, 3) $$, 'A new status can be set');
select results_eq($$ select words, ends_at = now() + interval '3 hours' from public.statuses $$, $$ values ('Up for chai'::text, true) $$, 'It replaces the old one');
insert into ids select 'chai', id from public.statuses where words = 'Up for chai';
select throws_ok($$ select public.join_status(pg_temp.id('chai'), true) $$, '22023', null, 'You cannot join yourself');

-- Alice joins.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select lives_ok($$ select public.join_status(pg_temp.id('chai'), true) $$, 'Another member can join');
select lives_ok($$ select public.join_status(pg_temp.id('chai'), true) $$, 'Joining twice is harmless');
select results_eq($$ select user_id from public.status_joins $$, $$ values ('00000000-0000-0000-0000-00000000000a'::uuid) $$, 'They are in once');
select lives_ok($$ select public.join_status(pg_temp.id('chai'), false) $$, 'They can change their mind');
select is((select count(*)::int from public.status_joins), 0, 'And are out');
select public.join_status(pg_temp.id('chai'), true);

-- The table API is read-only.
select throws_ok($$ insert into public.statuses (group_id, user_id, emoji, joinable, ends_at) values ('60000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c', 'x', true, now() + interval '1 hour') $$,
  '42501', null, 'Nobody can set someone else''s status');
select throws_ok($$ update public.statuses set words = 'x' $$, '42501', null, 'Statuses cannot be edited directly');
select throws_ok($$ insert into public.status_joins values (pg_temp.id('chai'), '60000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c') $$,
  '42501', null, 'Nobody can join as someone else');

-- Cross-group: Bob, and Erin who left.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is((select count(*)::int from public.statuses) + (select count(*)::int from public.status_joins), 0, 'Bob cannot see group A''s statuses');
select throws_ok($$ select public.set_status('60000000-0000-0000-0000-00000000000a', '☕', 'x', true, 3) $$, '42501', null, 'Or set one there');
select throws_ok($$ select public.join_status(pg_temp.id('chai'), true) $$, 'P0002', null, 'Or join one');
select lives_ok($$ select public.clear_status('60000000-0000-0000-0000-00000000000a') $$, 'Clearing where he has none does nothing');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000e","role":"authenticated"}';
select is((select count(*)::int from public.statuses), 0, 'Someone who left cannot see them either');

-- Expiry.
reset role;
select is((select count(*)::int from public.statuses), 1, 'Bob cleared nothing');
update public.statuses set set_at = now() - interval '4 hours', ends_at = now() - interval '1 hour';
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select is((select count(*)::int from public.statuses) + (select count(*)::int from public.status_joins), 0, 'An expired status and its joins are hidden');
select throws_ok($$ select public.join_status(pg_temp.id('chai'), true) $$, 'P0002', null, 'And cannot be joined');
select public.set_status('60000000-0000-0000-0000-00000000000a', '😎', 'I''m free', true, 3);
reset role;
select is((select count(*)::int from public.statuses), 1, 'The next status set clears expired ones for good');
set local role authenticated;
select lives_ok($$ select public.clear_status('60000000-0000-0000-0000-00000000000a') $$, 'You can clear yours');
select is((select count(*)::int from public.statuses), 0, 'And it is gone');

select * from finish();
rollback;
