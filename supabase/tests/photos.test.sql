-- pgTAP: photos. Uploading, sharing, expiring, cleaning up, cross-group isolation.
-- Run with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(35);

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
create function pg_temp.path(who text, file text, gid text default 'a') returns text language sql as $$
  select '60000000-0000-0000-0000-00000000000' || gid || '/00000000-0000-0000-0000-00000000000' || who || '/' || file || '.jpg' $$;
-- What the storage server does when someone uploads: insert as them, with their id as the owner.
create function pg_temp.upload(file text) returns void language sql as $$
  insert into storage.objects (bucket_id, name, owner_id) values ('photos', file, auth.uid()::text) $$;

select is((select public from storage.buckets where id = 'photos'), false, 'The bucket is private');
select is((select allowed_mime_types from storage.buckets where id = 'photos'), array['image/jpeg'], 'And takes only JPEGs');

-- Uploading.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select lives_ok($$ select pg_temp.upload(pg_temp.path('c', 'beach001')) $$, 'A member can upload to their own folder');
select throws_ok($$ select pg_temp.upload(pg_temp.path('a', 'beach001')) $$, '42501', null, 'But not to someone else''s');
select throws_ok($$ select pg_temp.upload(pg_temp.path('c', 'beach001', 'b')) $$, '42501', null, 'Or to another group');
select throws_ok($$ select pg_temp.upload('beach.jpg') $$, '42501', null, 'Or outside any folder');
select throws_ok($$ select pg_temp.upload(pg_temp.path('c', '../beach001')) $$, '42501', null, 'Or under an odd name');
select is((select count(*)::int from storage.objects), 0, 'A file nobody shared cannot be read');

-- Sharing.
select throws_ok($$ select public.add_photo('60000000-0000-0000-0000-00000000000a', pg_temp.path('c', 'missing1'), null) $$, '22023', null, 'A photo needs its file');
select lives_ok($$ insert into ids select 'beach', public.add_photo('60000000-0000-0000-0000-00000000000a', pg_temp.path('c', 'beach001'), ' Goa! ') $$, 'A member can share what they uploaded');
select results_eq($$ select caption, author, expires_at = now() + interval '24 hours' from public.photos $$,
  $$ values ('Goa!'::text, '00000000-0000-0000-0000-00000000000c'::uuid, true) $$, 'It is trimmed, theirs, and lasts 24 hours');
select throws_ok($$ select public.add_photo('60000000-0000-0000-0000-00000000000a', pg_temp.path('c', 'beach001'), null) $$, '23505', null, 'The same file cannot be shared twice');
select throws_ok($$ update public.photos set expires_at = now() + interval '1 year' $$, '42501', null, 'Nobody can extend a photo');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select is((select count(*)::int from storage.objects), 1, 'Members can open the file');
select throws_ok($$ select public.add_photo('60000000-0000-0000-0000-00000000000a', pg_temp.path('c', 'beach001'), null) $$, '22023', null, 'Nobody can share someone else''s file');
select lives_ok($$ insert into ids select 'wow', public.add_comment('Wow', on_photo => pg_temp.id('beach')) $$, 'Photos take comments');
select lives_ok($$ select public.react('🔥', on_photo => pg_temp.id('beach')) $$, 'And reactions');
select lives_ok($$ select public.react('👍', on_comment => pg_temp.id('wow')) $$, 'And reactions on comments');

-- Cross-group: Bob.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is((select count(*)::int from public.photos) + (select count(*)::int from storage.objects), 0, 'Bob can see neither the photo nor its file');
select throws_ok($$ select public.add_photo('60000000-0000-0000-0000-00000000000a', 'x', null) $$, '42501', null, 'Or share in group A');
select throws_ok($$ select public.add_comment('x', on_photo => pg_temp.id('beach')) $$, 'P0002', null, 'Or comment');
select throws_ok($$ select public.react('👍', on_photo => pg_temp.id('beach')) $$, 'P0002', null, 'Or react');
select throws_ok($$ select public.delete_photo(pg_temp.id('beach')) $$, 'P0002', null, 'Or delete');
select throws_ok($$ select public.take_dead_photos() $$, '42501', null, 'Members cannot run the clean-up');

-- After 24 hours.
reset role;
update public.photos set created_at = now() - interval '24 hours', expires_at = now();
update storage.objects set created_at = now() - interval '24 hours' where name = pg_temp.path('c', 'beach001');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select is((select count(*)::int from public.photos) + (select count(*)::int from storage.objects), 0, 'An expired photo is gone, even for whoever took it');
select is((select count(*)::int from public.comments) + (select count(*)::int from public.reactions), 0, 'So are its comments and reactions');
select throws_ok($$ select public.react('👍', on_comment => pg_temp.id('wow')) $$, 'P0002', null, 'Which take no more reactions');

-- Clean-up. "fresh" is uploaded but not shared yet, "kept" is shared.
select pg_temp.upload(pg_temp.path('c', 'fresh001'));
select pg_temp.upload(pg_temp.path('c', 'kept0001'));
insert into ids select 'kept', public.add_photo('60000000-0000-0000-0000-00000000000a', pg_temp.path('c', 'kept0001'), null);
reset role;
update storage.objects set created_at = now() - interval '2 hours' where name = pg_temp.path('c', 'kept0001');
set local role service_role;
select results_eq($$ select public.take_dead_photos() $$, $$ values (pg_temp.path('c', 'beach001')) $$, 'Clean-up names only the expired file');
reset role;
select is((select count(*)::int from public.photos), 1, 'And removes its row');

-- Deleting.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select pg_temp.upload(pg_temp.path('a', 'alice001'));
insert into ids select 'alice', public.add_photo('60000000-0000-0000-0000-00000000000a', pg_temp.path('a', 'alice001'), null);
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select throws_ok($$ select public.delete_photo(pg_temp.id('alice')) $$, '42501', null, 'Other members cannot delete a photo');
select lives_ok($$ select public.delete_photo(pg_temp.id('kept')) $$, 'Whoever shared it can');
select is((select count(*)::int from storage.objects where name = pg_temp.path('c', 'kept0001')), 0, 'And its file is unreadable at once');
reset role;
select ok(pg_temp.path('c', 'kept0001') in (select public.take_dead_photos()), 'And next in line for clean-up');

-- The daily limit.
insert into storage.objects (bucket_id, name, owner_id) select 'photos', pg_temp.path('a', 'many' || lpad(n::text, 4, '0')), '00000000-0000-0000-0000-00000000000a' from generate_series(2, 30) n;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select throws_ok($$ select pg_temp.upload(pg_temp.path('a', 'onemore1')) $$, '42501', null, 'Thirty files a day is the limit');
select lives_ok($$ select public.delete_photo(pg_temp.id('alice')) $$, 'Sharing less is always possible');

select * from finish();
rollback;
