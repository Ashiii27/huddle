-- pgTAP: two users in two groups must not be able to see or touch each other's data.
-- Run with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

-- Two users, two groups.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@example.test'),
  ('00000000-0000-0000-0000-00000000000c', 'carol@example.test');
insert into public.groups (id, name, created_by) values
  ('10000000-0000-0000-0000-00000000000a', 'Alice crew', '00000000-0000-0000-0000-00000000000a'),
  ('10000000-0000-0000-0000-00000000000b', 'Bob crew',   '00000000-0000-0000-0000-00000000000b');

-- Carol is a plain member of Alice's group.
insert into public.memberships (group_id, user_id) values
  ('10000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c');

-- Act as Alice.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';

select is((select count(*)::int from public.groups), 1, 'Alice sees only her own group');
select is((select count(*)::int from public.groups where id = '10000000-0000-0000-0000-00000000000b'), 0,
  'Alice cannot read Bob''s group by id (IDOR)');
select is((select count(*)::int from public.memberships where group_id = '10000000-0000-0000-0000-00000000000b'), 0,
  'Alice cannot list Bob''s members');

update public.groups set name = 'pwned' where id = '10000000-0000-0000-0000-00000000000b';
select throws_ok(
  $$ insert into public.memberships (group_id, user_id) values
       ('10000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000a') $$,
  '42501', null, 'Alice cannot add herself to Bob''s group');
select throws_ok(
  $$ insert into public.invites (group_id, code_hash, created_by) values
       ('10000000-0000-0000-0000-00000000000b', 'x', '00000000-0000-0000-0000-00000000000a') $$,
  '42501', null, 'Alice cannot mint invites for Bob''s group');

-- Act as Carol: a member must not be able to promote herself.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select throws_ok(
  $$ update public.memberships set role = 'owner' where user_id = '00000000-0000-0000-0000-00000000000c' $$,
  '42501', null, 'A member cannot promote themselves to owner');

reset role;
select is((select name from public.groups where id = '10000000-0000-0000-0000-00000000000b'), 'Bob crew',
  'Bob''s group name is unchanged after Alice''s update attempt');

select * from finish();
rollback;
