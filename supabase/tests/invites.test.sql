-- pgTAP: invite links. Minting, previewing, redeeming, limits and cross-group isolation.
-- Run with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'owner@example.test'),
  ('00000000-0000-0000-0000-0000000000b2', 'friend@example.test'),
  ('00000000-0000-0000-0000-0000000000c3', 'stranger@example.test'),
  ('00000000-0000-0000-0000-0000000000d4', 'guesser@example.test');
insert into public.groups (id, name, created_by) values
  ('20000000-0000-0000-0000-0000000000a1', 'Owner crew', '00000000-0000-0000-0000-0000000000a1'),
  ('20000000-0000-0000-0000-0000000000c3', 'Stranger crew', '00000000-0000-0000-0000-0000000000c3');

create temp table codes (label text primary key, code text, invite_id uuid);
grant all on codes to authenticated;

-- Owner mints an invite.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
insert into codes select 'main', code, invite_id from public.create_invite('20000000-0000-0000-0000-0000000000a1', 2, 7);
select matches((select code from codes where label = 'main'), '^[A-Z2-7]{26}$', 'Codes are 26 base32 characters (128 bits)');
select is((select count(*)::int from public.invites where code_hash = (select code from codes where label = 'main')), 0,
  'The plain code is not stored');
select throws_ok(
  $$ update public.invites set uses = 0, max_uses = 50 $$, '42501', null,
  'Owners cannot rewrite invite counters through the API');
select throws_ok(
  $$ insert into public.invites (group_id, code_hash, created_by) values
       ('20000000-0000-0000-0000-0000000000a1', 'chosen', '00000000-0000-0000-0000-0000000000a1') $$,
  '42501', null, 'Owners cannot insert an invite with a hash they chose');
select throws_ok(
  $$ select * from public.create_invite('20000000-0000-0000-0000-0000000000c3') $$, '42501', null,
  'Owner cannot mint invites for a group they do not own');

-- Friend previews and redeems.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}';
select is((select count(*)::int from public.groups), 0, 'Before joining, the friend sees no groups');
select results_eq(
  $$ select status, name, member_count, already_member from public.preview_invite((select lower(code) from codes where label = 'main')) $$,
  $$ values ('ok'::text, 'Owner crew'::text, 1, false) $$,
  'Preview shows the group name and size, and codes are case-insensitive');
select is((select status from public.redeem_invite((select code from codes where label = 'main'))), 'ok', 'Friend redeems the invite');
select is((select count(*)::int from public.groups), 1, 'After joining, the friend sees the group');
select is((select count(*)::int from public.memberships where group_id = '20000000-0000-0000-0000-0000000000a1'), 2,
  'After joining, the friend sees the roster');
select is((select role::text from public.memberships where user_id = auth.uid()), 'member', 'Joiners are plain members');
select is((select status from public.redeem_invite((select code from codes where label = 'main'))), 'ok',
  'Redeeming again while a member is a no-op');
select throws_ok(
  $$ select * from public.create_invite('20000000-0000-0000-0000-0000000000a1') $$, '42501', null,
  'Plain members cannot mint invites');
select is((select count(*)::int from public.invites), 0, 'Plain members cannot list invites');

-- Stranger uses the last seat; the invite is then full.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c3","role":"authenticated"}';
select is((select status from public.redeem_invite((select code from codes where label = 'main'))), 'ok', 'A second person can join');
reset role;
select is((select uses from public.invites where id = (select invite_id from codes where label = 'main')), 2,
  'The repeat redeem did not use up a seat');
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000e5', 'late@example.test');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e5","role":"authenticated"}';
select is((select status from public.redeem_invite((select code from codes where label = 'main'))), 'full', 'A used-up invite is refused');

-- Owner revokes a second invite; expired invites are refused too.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
insert into codes select 'revoked', code, invite_id from public.create_invite('20000000-0000-0000-0000-0000000000a1');
insert into codes select 'expired', code, invite_id from public.create_invite('20000000-0000-0000-0000-0000000000a1');
insert into codes select 'fresh', code, invite_id from public.create_invite('20000000-0000-0000-0000-0000000000a1');
update public.invites set revoked_at = now() where id = (select invite_id from codes where label = 'revoked');
reset role;
update public.invites set expires_at = now() - interval '1 minute' where id = (select invite_id from codes where label = 'expired');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e5","role":"authenticated"}';
select is((select status from public.redeem_invite((select code from codes where label = 'revoked'))), 'revoked', 'A revoked invite is refused');
select is((select status from public.redeem_invite((select code from codes where label = 'expired'))), 'expired', 'An expired invite is refused');
select is((select count(*)::int from public.groups), 0, 'Refused joiners see no groups');

-- Guessing is rate limited: after 10 wrong codes even a valid code is refused for the hour.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d4","role":"authenticated"}';
select count(*) from generate_series(1, 10) n, public.redeem_invite('WRONGCODE' || n) r where r.status = 'invalid';
select is((select status from public.redeem_invite((select code from codes where label = 'fresh'))), 'rate_limited',
  'After 10 wrong guesses, redemption is locked');
select throws_ok($$ select * from public.invite_attempts $$, '42501', null, 'Users cannot read or clear the attempt log');

select * from finish();
rollback;
