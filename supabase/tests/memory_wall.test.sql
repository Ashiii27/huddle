-- pgTAP: keeping photos, and photos on past plans. Who may keep, limits, cross-group isolation.
-- Run with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(21);

-- Alice owns group A with Carol. Bob owns group B.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@example.test'),
  ('00000000-0000-0000-0000-00000000000c', 'carol@example.test');
insert into public.groups (id, name, created_by) values
  ('60000000-0000-0000-0000-00000000000a', 'Alice crew', '00000000-0000-0000-0000-00000000000a'),
  ('60000000-0000-0000-0000-00000000000b', 'Bob crew',   '00000000-0000-0000-0000-00000000000b');
insert into public.memberships (group_id, user_id) values
  ('60000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c');

create temp table ids (label text primary key, id uuid);
grant all on ids to authenticated;
create function pg_temp.id(l text) returns uuid language sql as $$ select id from ids where label = l $$;
-- Uploads a file as the current person and returns its path.
create function pg_temp.upload(file text, gid text default 'a') returns text language plpgsql as $$
declare p text := '60000000-0000-0000-0000-00000000000' || gid || '/' || auth.uid() || '/' || file || '.jpg';
begin insert into storage.objects (bucket_id, name, owner_id) values ('photos', p, auth.uid()::text); return p; end $$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
insert into ids select 'bobplan', public.create_plan('60000000-0000-0000-0000-00000000000b', 'Bob', array[now() + interval '1 day']);

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
insert into ids select 'kept', public.add_photo('60000000-0000-0000-0000-00000000000a', pg_temp.upload('kept0001'), null);
insert into ids select 'gone', public.add_photo('60000000-0000-0000-0000-00000000000a', pg_temp.upload('gone0001'), null);
insert into ids select 'plan', public.create_plan('60000000-0000-0000-0000-00000000000a', 'Goa', array[now() + interval '1 day']);

-- Keeping.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select throws_ok($$ select public.keep_photo(pg_temp.id('kept')) $$, '42501', null, 'Not even the owner can keep someone else''s photo');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select throws_ok($$ select public.keep_photo(pg_temp.id('kept')) $$, 'P0002', null, 'Another group cannot find it');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select lives_ok($$ select public.keep_photo(pg_temp.id('kept')) $$, 'Whoever shared it can keep it');
select lives_ok($$ select public.keep_photo(pg_temp.id('kept')) $$, 'Twice is fine');
select throws_ok($$ select public.check_wall_space('60000000-0000-0000-0000-00000000000a') $$, '42501', null, 'The space check is internal');

-- Plans.
select throws_ok($$ select public.add_photo('60000000-0000-0000-0000-00000000000a', pg_temp.upload('early001'), null, pg_temp.id('plan')) $$, '22023', null, 'No photos on a plan nobody confirmed');
select public.confirm_plan(pg_temp.id('plan'), (select id from public.plan_options where plan_id = pg_temp.id('plan')), null);
select throws_ok($$ select public.add_photo('60000000-0000-0000-0000-00000000000a', pg_temp.upload('early002'), null, pg_temp.id('plan')) $$, '22023', null, 'Or one still to come');
reset role;
update public.plan_options set starts_at = now() - interval '1 hour' where plan_id = pg_temp.id('plan');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select lives_ok($$ insert into ids select 'goa', public.add_photo('60000000-0000-0000-0000-00000000000a', pg_temp.upload('goa00001'), 'Beach', pg_temp.id('plan')) $$, 'Anyone can add to one that has started');
select results_eq($$ select plan_id, expires_at::text from public.photos where id = pg_temp.id('goa') $$, $$ select pg_temp.id('plan'), 'infinity'::text $$, 'It is kept from the start');
select throws_ok($$ select public.add_photo('60000000-0000-0000-0000-00000000000a', pg_temp.upload('cross001'), null, pg_temp.id('bobplan')) $$, '22023', null, 'Another group''s plan is refused');
select lives_ok($$ select public.add_photo('60000000-0000-0000-0000-00000000000a', pg_temp.upload('oldcall1'), null) $$, 'The call without a plan still works');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is((select count(*)::int from public.photos) + (select count(*)::int from storage.objects), 0, 'Bob sees none of it, files included');
select throws_ok($$ select public.add_photo('60000000-0000-0000-0000-00000000000a', 'x', null, pg_temp.id('plan')) $$, '42501', null, 'Or add to it');

-- A month later.
reset role;
update public.photos set created_at = created_at - interval '30 days', expires_at = expires_at - interval '30 days';
update storage.objects set created_at = created_at - interval '30 days' where bucket_id = 'photos';
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select set_eq($$ select id from public.photos $$, $$ select id from ids where label in ('kept', 'goa') $$, 'Only kept photos are left');
select lives_ok($$ select public.add_comment('Take me back', on_photo => pg_temp.id('kept')) $$, 'They still take comments');
select lives_ok($$ select public.react('❤️', on_photo => pg_temp.id('goa')) $$, 'And reactions');
reset role;
select ok(not exists (select 1 from public.take_dead_photos() f where f like '%kept0001%' or f like '%goa00001%'), 'Clean-up leaves their files alone');
set local role authenticated;
select throws_ok($$ select public.keep_photo(pg_temp.id('gone')) $$, 'P0002', null, 'Too late for one that expired');

-- The limit.
reset role;
insert into public.photos (group_id, author, path, expires_at)
select '60000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', 'fill/' || n, 'infinity' from generate_series(3, 1000) n;
set local role authenticated;
insert into ids select 'extra', public.add_photo('60000000-0000-0000-0000-00000000000a', pg_temp.upload('extra001'), null);
select throws_ok($$ select public.keep_photo(pg_temp.id('extra')) $$, '22023', null, 'A thousand is the limit');
select lives_ok($$ select public.delete_photo(pg_temp.id('goa')) $$, 'A kept photo can be deleted');
select lives_ok($$ select public.keep_photo(pg_temp.id('extra')) $$, 'Which makes room');

select * from finish();
rollback;
