-- pgTAP: comments and nudges. Writing, replying, deleting, daily limits, cross-group isolation.
-- Run with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(45);

-- Alice owns group A with Carol and Dev. Erin left it. Bob owns group B.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@example.test'),
  ('00000000-0000-0000-0000-00000000000c', 'carol@example.test'),
  ('00000000-0000-0000-0000-00000000000d', 'dev@example.test'),
  ('00000000-0000-0000-0000-00000000000e', 'erin@example.test');
insert into public.groups (id, name, created_by) values
  ('60000000-0000-0000-0000-00000000000a', 'Alice crew', '00000000-0000-0000-0000-00000000000a'),
  ('60000000-0000-0000-0000-00000000000b', 'Bob crew',   '00000000-0000-0000-0000-00000000000b');
insert into public.memberships (group_id, user_id, left_at) values
  ('60000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c', null),
  ('60000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000d', null),
  ('60000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000e', now());

create temp table ids (label text primary key, id uuid);
grant all on ids to authenticated;
create function pg_temp.id(l text) returns uuid language sql as $$ select id from ids where label = l $$;

-- Carol makes two plans and an expense that Dev owes half of.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
insert into ids select 'dinner', public.create_plan('60000000-0000-0000-0000-00000000000a', 'Dinner', array[now() + interval '2 days']);
insert into ids select 'movie', public.create_plan('60000000-0000-0000-0000-00000000000a', 'Movie', array[now() + interval '2 days']);
insert into ids select 'pizza', public.create_expense('60000000-0000-0000-0000-00000000000a', 'Pizza', 1000, '00000000-0000-0000-0000-00000000000c',
  '[{"user_id":"00000000-0000-0000-0000-00000000000c","share_paise":500},{"user_id":"00000000-0000-0000-0000-00000000000d","share_paise":500}]');

-- Comments.
select lives_ok($$ insert into ids select 'c1', public.add_comment('  8 instead?  ', on_plan => pg_temp.id('dinner')) $$, 'A member can comment on a plan');
select results_eq($$ select body, author, group_id from public.comments $$,
  $$ values ('8 instead?'::text, '00000000-0000-0000-0000-00000000000c'::uuid, '60000000-0000-0000-0000-00000000000a'::uuid) $$,
  'It is trimmed and recorded under them');
select lives_ok($$ insert into ids select 'e1', public.add_comment('Extra cheese', on_expense => pg_temp.id('pizza')) $$, 'And on an expense');
select throws_ok($$ select public.add_comment('  ', on_plan => pg_temp.id('dinner')) $$, '23514', null, 'A blank comment is refused');
select throws_ok($$ select public.add_comment(null, on_plan => pg_temp.id('dinner')) $$, '23514', null, 'A missing comment is refused');
select throws_ok($$ select public.add_comment(repeat('x', 301), on_plan => pg_temp.id('dinner')) $$, '23514', null, 'A long comment is refused');
select throws_ok($$ select public.add_comment('x') $$, '22023', null, 'A comment needs something to be about');
select throws_ok($$ select public.add_comment('x', on_plan => pg_temp.id('dinner'), on_expense => pg_temp.id('pizza')) $$,
  '22023', null, 'But only one thing');

-- Dev replies.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated"}';
select lives_ok($$ insert into ids select 'r1', public.add_comment('Works', on_plan => pg_temp.id('dinner'), reply_to => pg_temp.id('c1')) $$, 'A member can reply');
select throws_ok($$ select public.add_comment('x', on_plan => pg_temp.id('dinner'), reply_to => pg_temp.id('r1')) $$, '22023', null, 'Replies go one level deep');
select throws_ok($$ select public.add_comment('x', on_plan => pg_temp.id('movie'), reply_to => pg_temp.id('c1')) $$, '22023', null, 'A reply stays on the same plan');
select throws_ok($$ select public.add_comment('x', on_expense => pg_temp.id('pizza'), reply_to => pg_temp.id('c1')) $$, '22023', null, 'And cannot cross to an expense');

-- The table API is read-only.
select throws_ok($$ insert into public.comments (group_id, plan_id, author, body) values ('60000000-0000-0000-0000-00000000000a', pg_temp.id('dinner'), '00000000-0000-0000-0000-00000000000c', 'x') $$,
  '42501', null, 'Nobody can comment as someone else');
select throws_ok($$ update public.comments set body = 'x' $$, '42501', null, 'Comments cannot be edited directly');
select throws_ok($$ delete from public.comments $$, '42501', null, 'Or removed directly');
select throws_ok($$ insert into public.nudges (group_id, from_user, to_user) values ('60000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000d') $$,
  '42501', null, 'Nobody can nudge as someone else');
select throws_ok($$ delete from public.nudges $$, '42501', null, 'Or erase a nudge to get around the limit');

-- Deleting.
select throws_ok($$ select public.delete_comment(pg_temp.id('c1')) $$, '42501', null, 'Other members cannot delete a comment');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select lives_ok($$ select public.delete_comment(pg_temp.id('c1')) $$, 'The author can');
select lives_ok($$ select public.delete_comment(pg_temp.id('c1')) $$, 'Deleting twice is harmless');
select results_eq($$ select body, deleted_at is not null from public.comments where id = pg_temp.id('c1') $$, $$ values (null::text, true) $$, 'The words are gone, not hidden');
select is((select count(*)::int from public.comments where parent_id = pg_temp.id('c1')), 1, 'Its reply stays');
select throws_ok($$ select public.add_comment('x', on_plan => pg_temp.id('dinner'), reply_to => pg_temp.id('c1')) $$, '22023', null, 'A deleted comment takes no more replies');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select lives_ok($$ select public.delete_comment(pg_temp.id('r1')) $$, 'The owner can delete anyone''s');

-- Nudging about a plan. Alice has answered; Dev has not.
select public.answer_plan(pg_temp.id('dinner'), '{}');
select lives_ok($$ select public.nudge_about_plan(pg_temp.id('dinner'), '00000000-0000-0000-0000-00000000000d') $$, 'A member can nudge someone who has not answered');
select throws_ok($$ select public.nudge_about_plan(pg_temp.id('dinner'), '00000000-0000-0000-0000-00000000000a') $$, '22023', null, 'Not themselves');
select throws_ok($$ select public.nudge_about_plan(pg_temp.id('dinner'), '00000000-0000-0000-0000-00000000000e') $$, '22023', null, 'Not someone who left');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select throws_ok($$ select public.nudge_about_plan(pg_temp.id('dinner'), '00000000-0000-0000-0000-00000000000a') $$, '22023', null, 'Not someone who answered');
select throws_ok($$ select public.nudge_about_plan(pg_temp.id('dinner'), '00000000-0000-0000-0000-00000000000d') $$, '22023', null, 'Once a day per plan, whoever asks');
select lives_ok($$ select public.nudge_about_plan(pg_temp.id('movie'), '00000000-0000-0000-0000-00000000000d') $$, 'Another plan is separate');
reset role;
update public.nudges set created_at = now() - interval '25 hours' where plan_id = pg_temp.id('dinner');
set local role authenticated;
select lives_ok($$ select public.nudge_about_plan(pg_temp.id('dinner'), '00000000-0000-0000-0000-00000000000d') $$, 'The next day is fine');

-- Nudging to pay: Dev owes Carol.
select lives_ok($$ select public.nudge_to_pay('60000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000d') $$, 'Someone who is owed can nudge');
select throws_ok($$ select public.nudge_to_pay('60000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000d') $$, '22023', null, 'Once a day');
select throws_ok($$ select public.nudge_to_pay('60000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a') $$, '22023', null, 'Only people who owe');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select throws_ok($$ select public.nudge_to_pay('60000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000d') $$, '22023', null, 'Only from people who are owed');
select is((select count(*)::int from public.nudges where plan_id is null), 0, 'Others cannot see a nudge about money');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated"}';
select is((select count(*)::int from public.nudges where plan_id is null), 1, 'The person nudged can');

-- Cross-group: Bob against group A.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is((select count(*)::int from public.comments) + (select count(*)::int from public.nudges), 0, 'Bob cannot read group A''s comments or nudges');
select throws_ok($$ select public.add_comment('x', on_plan => pg_temp.id('dinner')) $$, 'P0002', null, 'Or comment on its plans');
select throws_ok($$ select public.delete_comment(pg_temp.id('e1')) $$, 'P0002', null, 'Or delete its comments');
select throws_ok($$ select public.nudge_about_plan(pg_temp.id('dinner'), '00000000-0000-0000-0000-00000000000d') $$, 'P0002', null, 'Or nudge about its plans');
select throws_ok($$ select public.nudge_to_pay('60000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000d') $$, '42501', null, 'Or nudge its members to pay');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000e","role":"authenticated"}';
select is((select count(*)::int from public.comments) + (select count(*)::int from public.nudges), 0, 'Someone who left cannot read them either');

-- Cancelled plans and deleted expenses take no comments.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select public.cancel_plan(pg_temp.id('movie'));
select public.delete_expense(pg_temp.id('pizza'));
select throws_ok($$ select public.add_comment('x', on_plan => pg_temp.id('movie')) $$, 'P0002', null, 'A cancelled plan takes no comments');
select throws_ok($$ select public.add_comment('x', on_expense => pg_temp.id('pizza')) $$, 'P0002', null, 'Nor does a deleted expense');

select * from finish();
rollback;
