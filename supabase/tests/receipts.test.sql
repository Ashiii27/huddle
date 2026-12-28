-- pgTAP: receipts. Who can add, see and remove one, cross-group isolation, clean-up.
-- Run with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

-- Alice owns group A with Carol and Dave. Bob owns group B.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@example.test'),
  ('00000000-0000-0000-0000-00000000000c', 'carol@example.test'),
  ('00000000-0000-0000-0000-00000000000d', 'dave@example.test');
insert into public.groups (id, name, created_by) values
  ('60000000-0000-0000-0000-00000000000a', 'Alice crew', '00000000-0000-0000-0000-00000000000a'),
  ('60000000-0000-0000-0000-00000000000b', 'Bob crew',   '00000000-0000-0000-0000-00000000000b');
insert into public.memberships (group_id, user_id) values
  ('60000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c'),
  ('60000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000d');

create temp table ids (label text primary key, id uuid);
grant all on ids to authenticated;
create function pg_temp.id(l text) returns uuid language sql as $$ select id from ids where label = l $$;
-- Uploads a file as the current person and returns its path.
create function pg_temp.upload(file text, gid text default 'a') returns text language plpgsql as $$
declare p text := '60000000-0000-0000-0000-00000000000' || gid || '/' || auth.uid() || '/' || file || '.jpg';
begin insert into storage.objects (bucket_id, name, owner_id) values ('receipts', p, auth.uid()::text); return p; end $$;

set local role authenticated;
-- Carol adds an expense she paid.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
insert into ids select 'cab', public.create_expense('60000000-0000-0000-0000-00000000000a', 'Cab', 1000,
  '00000000-0000-0000-0000-00000000000c', '[{"user_id":"00000000-0000-0000-0000-00000000000d","share_paise":1000}]');
select throws_ok($$ select public.set_receipt(pg_temp.id('cab'), 'nothing') $$, '22023', null, 'A receipt has to be uploaded first');
select lives_ok($$ select public.set_receipt(pg_temp.id('cab'), pg_temp.upload('cab00001')) $$, 'Whoever added the expense can add one');
select is((select amount_paise from public.expenses), 1000::bigint, 'The amount is untouched');
select throws_ok($$ select pg_temp.upload('cross001', 'b') $$, '42501', null, 'Nobody uploads into another group');
select throws_ok($$ update public.expenses set receipt = null $$, '42501', null, 'Or writes to the table directly');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated"}';
select is((select count(*)::int from storage.objects), 1, 'Dave, in the group, can open it');
select throws_ok($$ select public.set_receipt(pg_temp.id('cab'), null) $$, '42501', null, 'But not remove it');
select throws_ok($$ select public.set_receipt(pg_temp.id('cab'), pg_temp.upload('dave0001')) $$, '42501', null, 'Or replace it');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is((select count(*)::int from storage.objects), 0, 'Bob, in another group, cannot open it');
select throws_ok($$ select public.set_receipt(pg_temp.id('cab'), null) $$, 'P0002', null, 'Or find the expense');
insert into ids select 'bobs', public.create_expense('60000000-0000-0000-0000-00000000000b', 'Bob', 1000,
  '00000000-0000-0000-0000-00000000000b', '[{"user_id":"00000000-0000-0000-0000-00000000000b","share_paise":1000}]');
select throws_ok(
  $$ select public.set_receipt(pg_temp.id('bobs'), '60000000-0000-0000-0000-00000000000a/00000000-0000-0000-0000-00000000000c/cab00001.jpg') $$,
  '22023', null, 'Or open it by claiming it for his own expense');
select throws_ok($$ select * from public.take_dead_files() $$, '42501', null, 'Nobody signed in can run the clean-up');

set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select is((select count(*)::int from storage.objects), 0, 'Signed out, there is nothing');

-- The owner can replace it, and the old file dies.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select lives_ok($$ select public.set_receipt(pg_temp.id('cab'), pg_temp.upload('new00001')) $$, 'The group owner can replace it');
select is((select string_agg(name, ',') from storage.objects),
  '60000000-0000-0000-0000-00000000000a/00000000-0000-0000-0000-00000000000a/new00001.jpg', 'Only the new one can be opened');
reset role;
update storage.objects set created_at = now() - interval '2 hours' where bucket_id = 'receipts';
select is((select count(*)::int from public.take_dead_files() where file like '%/cab00001.jpg'), 1, 'The old file is named for deletion');
select is((select count(*)::int from public.take_dead_files() where file like '%/new00001.jpg'), 0, 'The new one is not');

-- Whoever paid can remove it.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select lives_ok($$ select public.set_receipt(pg_temp.id('cab'), null) $$, 'Whoever paid can remove it');
select is((select count(*)::int from storage.objects), 0, 'Then nobody can open it');

-- Deleting the expense hides its receipt.
select public.set_receipt(pg_temp.id('cab'), pg_temp.upload('last0001'));
select public.delete_expense(pg_temp.id('cab'));
select is((select count(*)::int from storage.objects), 0, 'A deleted expense takes its receipt with it');
select throws_ok($$ select public.set_receipt(pg_temp.id('cab'), null) $$, 'P0002', null, 'And cannot be changed');
reset role;
update storage.objects set created_at = now() - interval '2 hours' where bucket_id = 'receipts';
select is((select count(*)::int from public.take_dead_files() where file like '%/last0001.jpg'), 1, 'The file is deleted too');

select * from finish();
rollback;
