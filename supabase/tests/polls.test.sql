-- pgTAP: quick polls. Asking, voting, closing, deleting, cross-group isolation.
-- Run with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(28);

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

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
insert into ids select 'bob', public.create_poll('60000000-0000-0000-0000-00000000000b', 'Bob?', array['a', 'b']);
insert into ids select 'bob a', id from public.poll_options where label = 'a';

-- Carol asks.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select lives_ok($$ insert into ids select 'food', public.create_poll('60000000-0000-0000-0000-00000000000a', ' Food? ', array[' Pizza ', 'Dosa', 'Momos']) $$, 'A member can ask');
insert into ids select label, id from public.poll_options;
select results_eq($$ select question, created_by, closes_at = now() + interval '1 day' from public.polls $$,
  $$ values ('Food?'::text, '00000000-0000-0000-0000-00000000000c'::uuid, true) $$, 'It is trimmed, theirs, and closes in a day');
select results_eq($$ select label from public.poll_options order by position $$, $$ values ('Pizza'::text), ('Dosa'), ('Momos') $$, 'Choices keep their order');
select throws_ok($$ select public.create_poll('60000000-0000-0000-0000-00000000000a', 'x', array['a']) $$, '22023', null, 'One choice is not a poll');
select throws_ok($$ select public.create_poll('60000000-0000-0000-0000-00000000000a', 'x', array['1','2','3','4','5','6','7']) $$, '22023', null, 'Seven is too many');
select throws_ok($$ select public.create_poll('60000000-0000-0000-0000-00000000000a', 'x', null) $$, '22023', null, 'Missing choices are refused');
select throws_ok($$ select public.create_poll('60000000-0000-0000-0000-00000000000a', ' ', array['a', 'b']) $$, '23514', null, 'So is a blank question');
select throws_ok($$ select public.create_poll('60000000-0000-0000-0000-00000000000a', 'x', array['Dosa', ' dosa']) $$, '23505', null, 'And the same choice twice');
select throws_ok($$ select public.create_poll('60000000-0000-0000-0000-00000000000a', 'x', array['a', 'b'], 8) $$, '22023', null, 'And more than a week');
select is((select count(*)::int from public.polls), 1, 'Refused polls leave nothing behind');

-- Voting.
select lives_ok($$ select public.vote_poll(pg_temp.id('food'), pg_temp.id('Pizza')) $$, 'A member can vote');
select lives_ok($$ select public.vote_poll(pg_temp.id('food'), pg_temp.id('Dosa')) $$, 'And change it');
select results_eq($$ select option_id from public.poll_votes $$, $$ select pg_temp.id('Dosa') $$, 'Only the new vote counts');
select throws_ok($$ select public.vote_poll(pg_temp.id('food'), pg_temp.id('bob a')) $$, '22023', null, 'A choice from another poll is refused');
select lives_ok($$ select public.vote_poll(pg_temp.id('food'), null) $$, 'A vote can be taken back');
select is((select count(*)::int from public.poll_votes), 0, 'And is gone');
select throws_ok($$ insert into public.poll_votes values (pg_temp.id('food'), '60000000-0000-0000-0000-00000000000a', pg_temp.id('Pizza'), '00000000-0000-0000-0000-00000000000a') $$,
  '42501', null, 'Nobody can vote as someone else');
select throws_ok($$ update public.polls set question = 'x' $$, '42501', null, 'Polls cannot be edited directly');

-- Cross-group: Bob, and Erin who left.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is((select count(*)::int from public.polls where group_id = '60000000-0000-0000-0000-00000000000a')
  + (select count(*)::int from public.poll_options where group_id = '60000000-0000-0000-0000-00000000000a'), 0, 'Bob cannot read group A''s polls');
select throws_ok($$ select public.create_poll('60000000-0000-0000-0000-00000000000a', 'x', array['a', 'b']) $$, '42501', null, 'Or ask there');
select throws_ok($$ select public.vote_poll(pg_temp.id('food'), pg_temp.id('Pizza')) $$, 'P0002', null, 'Or vote');
select throws_ok($$ select public.delete_poll(pg_temp.id('food')) $$, 'P0002', null, 'Or delete');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000e","role":"authenticated"}';
select is((select count(*)::int from public.polls), 0, 'Someone who left cannot read them either');

-- Closing and deleting.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into ids select 'alice', public.create_poll('60000000-0000-0000-0000-00000000000a', 'Film?', array['a', 'b']);
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select throws_ok($$ select public.delete_poll(pg_temp.id('alice')) $$, '42501', null, 'Other members cannot delete a poll');
reset role;
update public.polls set closes_at = now() where id = pg_temp.id('food');
set local role authenticated;
select throws_ok($$ select public.vote_poll(pg_temp.id('food'), pg_temp.id('Pizza')) $$, '22023', null, 'A closed poll takes no votes');
select lives_ok($$ select public.delete_poll(pg_temp.id('food')) $$, 'Whoever asked can delete it');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select lives_ok($$ select public.delete_poll(pg_temp.id('alice')) $$, 'So can the owner');
select is((select count(*)::int from public.polls) + (select count(*)::int from public.poll_options), 0, 'And everything in it goes');

select * from finish();
rollback;
