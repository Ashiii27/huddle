-- pgTAP: nicknames, titles and the group banner. Who may set them, and cross-group isolation.
-- Run with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

-- Alice owns group A with Carol. Erin left it. Bob owns group B.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@example.test'),
  ('00000000-0000-0000-0000-00000000000c', 'carol@example.test'),
  ('00000000-0000-0000-0000-00000000000e', 'erin@example.test');
insert into public.profiles (id, name) values
  ('00000000-0000-0000-0000-00000000000a', 'Alice'),
  ('00000000-0000-0000-0000-00000000000b', 'Bob'),
  ('00000000-0000-0000-0000-00000000000c', 'Carol'),
  ('00000000-0000-0000-0000-00000000000e', 'Erin');
insert into public.groups (id, name, created_by) values
  ('60000000-0000-0000-0000-00000000000a', 'Alice crew', '00000000-0000-0000-0000-00000000000a'),
  ('60000000-0000-0000-0000-00000000000b', 'Bob crew',   '00000000-0000-0000-0000-00000000000b');
insert into public.memberships (group_id, user_id, left_at) values
  ('60000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c', null),
  ('60000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000e', now());

create function pg_temp.tag(who text, nick text, title text) returns void language sql as $$
  select public.name_member('60000000-0000-0000-0000-00000000000a', ('00000000-0000-0000-0000-00000000000' || who)::uuid, nick, title) $$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select lives_ok($$ select pg_temp.tag('a', ' Captain ', ' Always late ') $$, 'A member can name someone else');
select results_eq($$ select nickname, title from public.memberships where user_id = '00000000-0000-0000-0000-00000000000a' $$,
  $$ values ('Captain'::text, 'Always late'::text) $$, 'It is trimmed');
select lives_ok($$ select pg_temp.tag('c', 'Caz', null) $$, 'And themselves');
select throws_ok($$ select pg_temp.tag('c', 'alice', null) $$, '23505', null, 'Nobody can go by another member''s name');
select throws_ok($$ select pg_temp.tag('c', 'CAPTAIN', null) $$, '23505', null, 'Or their nickname');
select lives_ok($$ select pg_temp.tag('c', 'Carol', null) $$, 'Your own name is fine');
select lives_ok($$ select pg_temp.tag('c', 'Erin', null) $$, 'So is the name of someone who left');
select throws_ok($$ select pg_temp.tag('c', repeat('x', 31), null) $$, '23514', null, 'A nickname has a limit');
select throws_ok($$ select pg_temp.tag('c', null, repeat('x', 41)) $$, '23514', null, 'So does a title');
select throws_ok($$ select pg_temp.tag('e', 'Ghost', null) $$, 'P0002', null, 'Someone who left cannot be named');
select throws_ok($$ select pg_temp.tag('b', 'Ghost', null) $$, 'P0002', null, 'Nor someone from another group');
select throws_ok($$ update public.memberships set title = 'x' where user_id = '00000000-0000-0000-0000-00000000000a' $$, '42501', null, 'Titles cannot be written directly');
update public.groups set motto = 'x' where id = '60000000-0000-0000-0000-00000000000a';
select is((select motto from public.groups where id = '60000000-0000-0000-0000-00000000000a'), null, 'Members cannot change the banner');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select lives_ok($$ select pg_temp.tag('a', '', ' ') $$, 'Anyone can remove what they were given');
select results_eq($$ select nickname, title from public.memberships where user_id = '00000000-0000-0000-0000-00000000000a' $$,
  $$ values (null::text, null::text) $$, 'And it is gone');
select lives_ok($$ update public.groups set name = 'Crew', emoji = '🎉', color = '#27AE60', motto = 'Est. 2019' where id = '60000000-0000-0000-0000-00000000000a' $$, 'The owner can change the banner');
select is((select motto from public.groups where id = '60000000-0000-0000-0000-00000000000a'), 'Est. 2019', 'And it is saved');
select throws_ok($$ update public.groups set motto = repeat('x', 81) where id = '60000000-0000-0000-0000-00000000000a' $$, '23514', null, 'A motto has a limit');
select throws_ok($$ update public.groups set created_by = '00000000-0000-0000-0000-00000000000b' $$, '42501', null, 'Not even the owner can change who made the group');

-- Cross-group: Bob, and Erin who left.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select throws_ok($$ select pg_temp.tag('a', 'x', 'x') $$, '42501', null, 'Bob cannot name anyone in group A');
update public.groups set motto = 'hacked' where id = '60000000-0000-0000-0000-00000000000a';
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000e","role":"authenticated"}';
select throws_ok($$ select pg_temp.tag('e', 'x', 'x') $$, '42501', null, 'Someone who left cannot either');
reset role;
select is((select motto from public.groups where id = '60000000-0000-0000-0000-00000000000a'), 'Est. 2019', 'And Bob did not change its banner');

select * from finish();
rollback;
