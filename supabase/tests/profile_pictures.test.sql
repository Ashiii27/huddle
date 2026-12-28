-- pgTAP: profile pictures. Your own folder only, who can open one, cross-group isolation, clean-up.
-- Run with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

-- Alice and Carol share a group. Bob has his own.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@example.test'),
  ('00000000-0000-0000-0000-00000000000c', 'carol@example.test');
insert into public.profiles (id, name) values
  ('00000000-0000-0000-0000-00000000000a', 'Alice'),
  ('00000000-0000-0000-0000-00000000000b', 'Bob'),
  ('00000000-0000-0000-0000-00000000000c', 'Carol');
insert into public.groups (id, name, created_by) values
  ('60000000-0000-0000-0000-00000000000a', 'Alice crew', '00000000-0000-0000-0000-00000000000a'),
  ('60000000-0000-0000-0000-00000000000b', 'Bob crew',   '00000000-0000-0000-0000-00000000000b');
insert into public.memberships (group_id, user_id) values
  ('60000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c');

create function pg_temp.put(file text) returns void language sql as
  $$ insert into storage.objects (bucket_id, name, owner_id) values ('avatars', file, auth.uid()::text) $$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select lives_ok($$ select pg_temp.put('00000000-0000-0000-0000-00000000000a/face0001.jpg') $$, 'Alice uploads to her own folder');
select throws_ok($$ select pg_temp.put('00000000-0000-0000-0000-00000000000c/face0001.jpg') $$, '42501', null, 'Not to someone else''s');
select throws_ok($$ select pg_temp.put('00000000-0000-0000-0000-00000000000a/../face0001.jpg') $$, '42501', null, 'Or with an odd name');
select is((select count(*)::int from storage.objects), 0, 'A file no profile points to cannot be opened');
select lives_ok($$ update public.profiles set avatar_url = '00000000-0000-0000-0000-00000000000a/face0001.jpg' where id = auth.uid() $$, 'It becomes her picture');
select throws_ok($$ update public.profiles set avatar_url = 'https://example.test/track.jpg' where id = auth.uid() $$, '23514', null, 'A web address is refused');
select is((select count(*)::int from storage.objects), 1, 'She can open it');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select is((select count(*)::int from storage.objects), 1, 'Carol, in her group, can too');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is((select count(*)::int from storage.objects), 0, 'Bob, in another group, cannot');
select throws_ok($$ update public.profiles set avatar_url = '00000000-0000-0000-0000-00000000000a/face0001.jpg' where id = auth.uid() $$, '23514', null, 'Even by claiming her file as his');
select throws_ok($$ select * from public.take_dead_files() $$, '42501', null, 'Nobody signed in can run the clean-up');

set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select is((select count(*)::int from storage.objects), 0, 'Signed out, there is nothing');

-- Limit: ten a day. She has used one.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select pg_temp.put('00000000-0000-0000-0000-00000000000a/more000' || n || '.jpg') from generate_series(1, 9) n;
select throws_ok($$ select pg_temp.put('00000000-0000-0000-0000-00000000000a/toomany1.jpg') $$, '42501', null, 'Ten a day');

-- Clean-up.
reset role;
select is((select count(*)::int from public.take_dead_files() where bucket = 'avatars' and file like '00000000-0000-0000-0000-0000000000%'), 0, 'New files are left alone');
update storage.objects set created_at = now() - interval '2 hours' where bucket_id = 'avatars';
select is((select count(*)::int from public.take_dead_files() where bucket = 'avatars' and file like '00000000-0000-0000-0000-00000000000a/more%'), 9, 'Unused ones are named for deletion');
select is((select count(*)::int from public.take_dead_files() where file like '%/face0001.jpg'), 0, 'The one in use is not');
update public.profiles set avatar_url = null where id = '00000000-0000-0000-0000-00000000000a';
select is((select count(*)::int from public.take_dead_files() where file like '%/face0001.jpg'), 1, 'Until she removes it');

select * from finish();
rollback;
