-- pgTAP: spaces, posts, and comments on posts. Limits, deleting, cross-group isolation.
-- Run with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(30);

-- Alice owns group A with Carol and Dev. Bob owns group B.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@example.test'),
  ('00000000-0000-0000-0000-00000000000c', 'carol@example.test'),
  ('00000000-0000-0000-0000-00000000000d', 'dev@example.test');
insert into public.groups (id, name, created_by) values
  ('60000000-0000-0000-0000-00000000000a', 'Alice crew', '00000000-0000-0000-0000-00000000000a'),
  ('60000000-0000-0000-0000-00000000000b', 'Bob crew',   '00000000-0000-0000-0000-00000000000b');
insert into public.memberships (group_id, user_id) values
  ('60000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c'),
  ('60000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000d');

create temp table ids (label text primary key, id uuid);
grant all on ids to authenticated;
create function pg_temp.id(l text) returns uuid language sql as $$ select id from ids where label = l $$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select lives_ok($$ insert into ids select 'trips', public.create_space('60000000-0000-0000-0000-00000000000a', ' Trips ', '🌴') $$, 'A member can open a space');
select results_eq($$ select name, created_by from public.spaces $$, $$ values ('Trips'::text, '00000000-0000-0000-0000-00000000000c'::uuid) $$, 'It is trimmed and theirs');
select throws_ok($$ select public.create_space('60000000-0000-0000-0000-00000000000a', 'trips', '🌴') $$, '23505', 'there is already a space with that name', 'The same name twice is refused');
select throws_ok($$ select public.create_space('60000000-0000-0000-0000-00000000000a', ' ', '🌴') $$, '23514', null, 'So is a blank one');
select lives_ok($$ insert into ids select 'empty', public.create_space('60000000-0000-0000-0000-00000000000a', 'Empty', '📦') $$, 'A second space is fine');

-- Posts.
select lives_ok($$ insert into ids select 'goa', public.add_post(pg_temp.id('trips'), ' Goa in March? ') $$, 'A member can post');
select results_eq($$ select body, author, group_id from public.posts $$,
  $$ values ('Goa in March?'::text, '00000000-0000-0000-0000-00000000000c'::uuid, '60000000-0000-0000-0000-00000000000a'::uuid) $$, 'It is trimmed and theirs');
select throws_ok($$ select public.add_post(pg_temp.id('trips'), null) $$, '23514', null, 'An empty post is refused');
select throws_ok($$ select public.add_post(pg_temp.id('trips'), repeat('x', 1001)) $$, '23514', null, 'So is a very long one');
select throws_ok($$ insert into public.posts (space_id, group_id, author, body) values (pg_temp.id('trips'), '60000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', 'x') $$,
  '42501', null, 'Nobody can post as someone else');
select throws_ok($$ update public.spaces set name = 'x' $$, '42501', null, 'Spaces cannot be edited directly');

-- Comments on a post, and the old way of calling still works.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated"}';
select lives_ok($$ insert into ids select 'c1', public.add_comment('I am in', on_post => pg_temp.id('goa')) $$, 'A member can comment on a post');
select lives_ok($$ select public.add_comment('Me too', on_post => pg_temp.id('goa'), reply_to => pg_temp.id('c1')) $$, 'And reply');
insert into ids select 'plan', public.create_plan('60000000-0000-0000-0000-00000000000a', 'Goa', array[now() + interval '1 day']);
select lives_ok($$ select public.add_comment(words => 'x', on_plan => pg_temp.id('plan'), on_expense => null, reply_to => null) $$, 'Comments on plans work as before');
select throws_ok($$ select public.add_comment('x', on_plan => pg_temp.id('plan'), on_post => pg_temp.id('goa')) $$, '22023', null, 'One comment, one thing');
select throws_ok($$ select public.add_comment('x', on_plan => pg_temp.id('plan'), reply_to => pg_temp.id('c1')) $$, '22023', null, 'A reply cannot cross from a post to a plan');

-- Deleting.
select throws_ok($$ select public.delete_post(pg_temp.id('goa')) $$, '42501', null, 'Other members cannot delete a post');
select throws_ok($$ select public.delete_space(pg_temp.id('empty')) $$, '42501', null, 'Or someone else''s space');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select throws_ok($$ select public.delete_space(pg_temp.id('trips')) $$, '42501', null, 'Not even its maker can delete a space with posts');
select lives_ok($$ select public.delete_space(pg_temp.id('empty')) $$, 'But they can delete an empty one');

-- Cross-group: Bob against group A.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is((select count(*)::int from public.spaces) + (select count(*)::int from public.posts) + (select count(*)::int from public.comments), 0,
  'Bob cannot read group A''s spaces, posts or comments');
select throws_ok($$ select public.create_space('60000000-0000-0000-0000-00000000000a', 'x', 'x') $$, '42501', null, 'Or open a space there');
select throws_ok($$ select public.add_post(pg_temp.id('trips'), 'x') $$, 'P0002', null, 'Or post');
select throws_ok($$ select public.add_comment('x', on_post => pg_temp.id('goa')) $$, 'P0002', null, 'Or comment on a post');
select throws_ok($$ select public.delete_post(pg_temp.id('goa')) $$, 'P0002', null, 'Or delete a post');
select throws_ok($$ select public.delete_space(pg_temp.id('trips')) $$, 'P0002', null, 'Or a space');

-- The owner, and the limit.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select public.create_space('60000000-0000-0000-0000-00000000000a', 'Space ' || n, '📦') from generate_series(2, 12) n;
select throws_ok($$ select public.create_space('60000000-0000-0000-0000-00000000000a', 'One more', '📦') $$, '22023', null, 'Twelve is the limit');
select lives_ok($$ select public.delete_post(pg_temp.id('goa')) $$, 'The owner can delete any post');
select is((select count(*)::int from public.comments where post_id is not null), 0, 'Its comments go with it');
select lives_ok($$ select public.delete_space(pg_temp.id('trips')) $$, 'And the owner can delete any space');

select * from finish();
rollback;
