-- Huddle: comments on plans and expenses, and nudges. See docs/adr/0007-comments-and-nudges.md.
--
-- Clients can only read these tables; every write goes through a function.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.comments (
  id          uuid primary key default gen_random_uuid(),
  group_id    uuid not null references public.groups (id) on delete cascade,
  plan_id     uuid,
  expense_id  uuid,
  parent_id   uuid,                      -- null: a comment; set: a reply to one
  author      uuid not null references auth.users (id) on delete cascade,
  body        text check (char_length(body) between 1 and 300),
  created_at  timestamptz not null default now(),
  deleted_at  timestamptz,
  unique (id, group_id),
  check (num_nonnulls(plan_id, expense_id) = 1),
  -- Deleting wipes the words but keeps the row, so replies still have something to hang from.
  check ((body is null) = (deleted_at is not null)),
  -- group_id is repeated for RLS; the foreign keys keep it equal to the plan's, expense's and parent's.
  foreign key (plan_id, group_id) references public.plans (id, group_id) on delete cascade,
  foreign key (expense_id, group_id) references public.expenses (id, group_id) on delete cascade,
  foreign key (parent_id, group_id) references public.comments (id, group_id) on delete cascade
);
create index comments_plan_idx on public.comments (plan_id, created_at) where plan_id is not null;
create index comments_expense_idx on public.comments (expense_id, created_at) where expense_id is not null;
create index comments_parent_idx on public.comments (parent_id) where parent_id is not null;
create index comments_group_time_idx on public.comments (group_id, created_at desc) where deleted_at is null;

create table public.nudges (
  id          uuid primary key default gen_random_uuid(),
  group_id    uuid not null references public.groups (id) on delete cascade,
  plan_id     uuid,                      -- null: a nudge to pay from_user back
  from_user   uuid not null references auth.users (id) on delete cascade,
  to_user     uuid not null references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  check (from_user <> to_user),
  foreign key (plan_id, group_id) references public.plans (id, group_id) on delete cascade
);
create index nudges_group_time_idx on public.nudges (group_id, created_at desc);
create index nudges_plan_idx on public.nudges (plan_id, to_user, created_at desc) where plan_id is not null;

-- ---------------------------------------------------------------------------
-- Row Level Security: members read, nobody writes through the table API
-- ---------------------------------------------------------------------------

alter table public.comments enable row level security;
alter table public.nudges   enable row level security;

create policy comments_select on public.comments for select to authenticated using (public.is_member(group_id));
-- The group sees who has been nudged about a plan. Being asked for money stays between the two people.
create policy nudges_select on public.nudges for select to authenticated
  using (public.is_member(group_id) and (plan_id is not null or (select auth.uid()) in (from_user, to_user)));

revoke all on public.comments, public.nudges from anon, authenticated;
grant select on public.comments, public.nudges to authenticated;

-- ---------------------------------------------------------------------------
-- add_comment: on a plan or an expense, or as a reply to a comment on the same one
-- ---------------------------------------------------------------------------

create or replace function public.add_comment(
  words text, on_plan uuid default null, on_expense uuid default null, reply_to uuid default null)
returns uuid
language plpgsql volatile security definer set search_path = ''
as $$
declare
  gid uuid;
  new_id uuid;
begin
  if num_nonnulls(on_plan, on_expense) <> 1 then
    raise exception 'comment on one plan or one expense' using errcode = '22023';
  end if;

  if on_plan is not null then
    select p.group_id into gid from public.plans p where p.id = on_plan and p.cancelled_at is null;
  else
    select e.group_id into gid from public.expenses e where e.id = on_expense and e.deleted_at is null;
  end if;
  -- Same answer for "doesn't exist" and "not your group", so ids can't be probed.
  if gid is null or not public.is_member(gid) then
    raise exception 'there is nothing here to comment on' using errcode = 'P0002';
  end if;

  if reply_to is not null then
    -- The lock stops the comment being deleted while the reply is saved.
    perform 1 from public.comments c
    where c.id = reply_to and c.parent_id is null and c.deleted_at is null
      and c.plan_id is not distinct from on_plan and c.expense_id is not distinct from on_expense
    for share;
    if not found then
      raise exception 'that comment can''t be replied to' using errcode = '22023';
    end if;
  end if;

  insert into public.comments (group_id, plan_id, expense_id, parent_id, author, body)
  values (gid, on_plan, on_expense, reply_to, auth.uid(), coalesce(btrim(words), ''))
  returning id into new_id;
  return new_id;
end;
$$;
revoke all on function public.add_comment(text, uuid, uuid, uuid) from public, anon;
grant execute on function public.add_comment(text, uuid, uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- delete_comment: whoever wrote it, or the group owner. Deleting twice is a no-op.
-- ---------------------------------------------------------------------------

create or replace function public.delete_comment(cid uuid)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  target public.comments;
begin
  select * into target from public.comments c where c.id = cid for update;
  if target.id is null or not public.is_member(target.group_id) then
    raise exception 'comment not found' using errcode = 'P0002';
  end if;
  if target.author <> auth.uid() and not public.is_owner(target.group_id) then
    raise exception 'only the person who wrote a comment or the group owner can delete it' using errcode = '42501';
  end if;
  update public.comments set body = null, deleted_at = now() where id = cid and deleted_at is null;
end;
$$;
revoke all on function public.delete_comment(uuid) from public, anon;
grant execute on function public.delete_comment(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- nudge_about_plan: any member, to someone who hasn't answered. A person gets at most one a
-- day for each plan, whoever sends it.
-- ---------------------------------------------------------------------------

create or replace function public.nudge_about_plan(pid uuid, who uuid)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  target public.plans;
begin
  select * into target from public.plans p where p.id = pid for share;
  if target.id is null or not public.is_member(target.group_id) then
    raise exception 'plan not found' using errcode = 'P0002';
  end if;
  if target.cancelled_at is not null or target.confirmed_time is not null or target.votes_close_at <= now()
    or not exists (select 1 from public.plan_options po where po.plan_id = pid and po.starts_at > now()) then
    raise exception 'voting has closed' using errcode = '22023';
  end if;
  if who = auth.uid() then
    raise exception 'you can''t nudge yourself' using errcode = '22023';
  end if;

  -- Locking their membership makes two nudges at the same moment take turns.
  perform 1 from public.memberships m
  where m.group_id = target.group_id and m.user_id = who and m.left_at is null for update;
  if not found then
    raise exception 'they are not in this group' using errcode = '22023';
  end if;
  if exists (select 1 from public.plan_answers a where a.plan_id = pid and a.user_id = who) then
    raise exception 'they have already answered' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.nudges n where n.plan_id = pid and n.to_user = who and n.created_at > now() - interval '1 day'
  ) then
    raise exception 'they were already nudged about this today' using errcode = '22023';
  end if;

  insert into public.nudges (group_id, plan_id, from_user, to_user) values (target.group_id, pid, auth.uid(), who);
end;
$$;
revoke all on function public.nudge_about_plan(uuid, uuid) from public, anon;
grant execute on function public.nudge_about_plan(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- nudge_to_pay: someone who is owed money, to someone who owes it. At most once a day from
-- one person to another.
-- ---------------------------------------------------------------------------

create or replace function public.nudge_to_pay(gid uuid, who uuid)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not public.is_member(gid) then
    raise exception 'you are not a member of this group' using errcode = '42501';
  end if;
  perform 1 from public.memberships m
  where m.group_id = gid and m.user_id = who and m.left_at is null for update;
  if not found then
    raise exception 'they are not in this group' using errcode = '22023';
  end if;
  if not exists (select 1 from public.group_balances b where b.group_id = gid and b.user_id = auth.uid() and b.net_paise > 0)
    or not exists (select 1 from public.group_balances b where b.group_id = gid and b.user_id = who and b.net_paise < 0) then
    raise exception 'they don''t owe you anything' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.nudges n
    where n.group_id = gid and n.plan_id is null and n.from_user = auth.uid() and n.to_user = who
      and n.created_at > now() - interval '1 day'
  ) then
    raise exception 'you already nudged them about this today' using errcode = '22023';
  end if;

  insert into public.nudges (group_id, from_user, to_user) values (gid, auth.uid(), who);
end;
$$;
revoke all on function public.nudge_to_pay(uuid, uuid) from public, anon;
grant execute on function public.nudge_to_pay(uuid, uuid) to authenticated;
