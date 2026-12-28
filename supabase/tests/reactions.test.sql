-- pgTAP: reactions. One each, replacing, taking back, disappearing, cross-group isolation.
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
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into ids select 'space', public.create_space('60000000-0000-0000-0000-00000000000a', 'Trips', '🌴');
insert into ids select 'post', public.add_post(pg_temp.id('space'), 'Goa?');
insert into ids select 'comment', public.add_comment('Or Manali', on_post => pg_temp.id('post'));
select public.set_status('60000000-0000-0000-0000-00000000000a', '😎', 'Free', true, 3);
insert into ids select 'status', id from public.statuses;

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select lives_ok($$ select public.react('❤️', on_post => pg_temp.id('post')) $$, 'A member can react to a post');
select lives_ok($$ select public.react('😂', on_comment => pg_temp.id('comment')) $$, 'And a comment');
select lives_ok($$ select public.react('🔥', on_status => pg_temp.id('status')) $$, 'And a status');
select is((select count(*)::int from public.reactions where user_id = '00000000-0000-0000-0000-00000000000c'), 3, 'One reaction on each');
select lives_ok($$ select public.react('👍', on_post => pg_temp.id('post')) $$, 'A second emoji is fine');
select results_eq($$ select emoji from public.reactions where post_id is not null $$, $$ values ('👍'::text) $$, 'It replaces the first');
select is((select count(*)::int from public.reactions), 3, 'And leaves the other two alone');
select lives_ok($$ select public.react(null, on_post => pg_temp.id('post')) $$, 'It can be taken back');
select is((select count(*)::int from public.reactions where post_id is not null), 0, 'And is gone');
select throws_ok($$ select public.react('💩', on_post => pg_temp.id('post')) $$, '23514', null, 'Only the six emoji');
select throws_ok($$ select public.react('👍') $$, '22023', null, 'It has to be about something');
select throws_ok($$ select public.react('👍', on_post => pg_temp.id('post'), on_comment => pg_temp.id('comment')) $$, '22023', null, 'And only one thing');
select throws_ok($$ insert into public.reactions (group_id, post_id, user_id, emoji) values ('60000000-0000-0000-0000-00000000000a', pg_temp.id('post'), '00000000-0000-0000-0000-00000000000a', '👍') $$,
  '42501', null, 'Nobody can react as someone else');

-- Cross-group: Bob, and Erin who left.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is((select count(*)::int from public.reactions), 0, 'Bob cannot read group A''s reactions');
select throws_ok($$ select public.react('👍', on_post => pg_temp.id('post')) $$, 'P0002', null, 'Or react to its posts');
select throws_ok($$ select public.react('👍', on_comment => pg_temp.id('comment')) $$, 'P0002', null, 'Or its comments');
select throws_ok($$ select public.react('👍', on_status => pg_temp.id('status')) $$, 'P0002', null, 'Or its statuses');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000e","role":"authenticated"}';
select throws_ok($$ select public.react('👍', on_post => pg_temp.id('post')) $$, 'P0002', null, 'Someone who left cannot react');

-- Reactions end with what they're on.
reset role;
update public.statuses set set_at = now() - interval '2 hours', ends_at = now() - interval '1 hour' where id = pg_temp.id('status');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select is((select count(*)::int from public.reactions where status_id is not null), 0, 'An expired status hides its reactions');
select throws_ok($$ select public.react('👍', on_status => pg_temp.id('status')) $$, 'P0002', null, 'And takes no more');
select public.delete_comment(pg_temp.id('comment'));
select throws_ok($$ select public.react('👍', on_comment => pg_temp.id('comment')) $$, 'P0002', null, 'Neither does a deleted comment');
select public.delete_post(pg_temp.id('post'));
reset role;
select is((select count(*)::int from public.reactions where status_id is null), 0, 'Deleting a post removes every reaction under it');

select * from finish();
rollback;
