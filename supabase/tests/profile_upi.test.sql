-- pgTAP: UPI IDs. Saving, removing, bad values, and who can see or change them.
-- Run with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@example.test');
insert into public.profiles (id, name) values
  ('00000000-0000-0000-0000-00000000000a', 'Alice'),
  ('00000000-0000-0000-0000-00000000000b', 'Bob');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select lives_ok(
  $$ update public.profiles set upi_id = 'alice.k-1@okhdfc' where id = '00000000-0000-0000-0000-00000000000a' $$,
  'A UPI ID can be saved');
select throws_ok(
  $$ update public.profiles set upi_id = 'not a upi id' where id = '00000000-0000-0000-0000-00000000000a' $$,
  '23514', null, 'Something else is refused');
select throws_ok(
  $$ update public.profiles set upi_id = 'alice@okhdfc&am=1' where id = '00000000-0000-0000-0000-00000000000a' $$,
  '23514', null, 'It cannot carry extra link parameters');

-- Bob shares no group with Alice.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is((select count(*)::int from public.profiles where upi_id is not null), 0, 'A stranger cannot see it');
update public.profiles set upi_id = 'bob@okaxis' where id = '00000000-0000-0000-0000-00000000000a';
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select is((select upi_id from public.profiles where id = '00000000-0000-0000-0000-00000000000a'), 'alice.k-1@okhdfc',
  'A stranger cannot change it');
select lives_ok(
  $$ update public.profiles set upi_id = null where id = '00000000-0000-0000-0000-00000000000a' $$,
  'It can be removed');

select * from finish();
rollback;
