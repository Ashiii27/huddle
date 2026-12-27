-- Huddle: the Hangout Planner. See docs/adr/0006-hangout-plans.md.
--
-- A plan offers times and, optionally, places. Everyone ticks what works for them, and the
-- person who made the plan (or the group owner) confirms one. Clients can only read these
-- tables; every write goes through a function.

create table public.plans (
  id               uuid primary key default gen_random_uuid(),
  group_id         uuid not null references public.groups (id) on delete cascade,
  title            text not null check (char_length(title) between 1 and 80),
  created_by       uuid not null references auth.users (id),
  created_at       timestamptz not null default now(),
  votes_close_at   timestamptz,          -- null: open until confirmed or cancelled
  confirmed_time   uuid,
  confirmed_place  uuid,
  cancelled_at     timestamptz,
  unique (id, group_id),
  check (confirmed_place is null or confirmed_time is not null)
);
create index plans_group_time_idx on public.plans (group_id, created_at desc) where cancelled_at is null;

create table public.plan_options (
  id         uuid primary key default gen_random_uuid(),
  plan_id    uuid not null,
  group_id   uuid not null,
  starts_at  timestamptz,
  place      text check (char_length(place) between 1 and 80),
  unique (id, plan_id),
  unique (id, group_id),
  -- An option is either a time or a place.
  check (num_nonnulls(starts_at, place) = 1),
  -- group_id is repeated on these tables for RLS; the foreign keys keep it equal to the plan's.
  foreign key (plan_id, group_id) references public.plans (id, group_id) on delete cascade
);
create unique index plan_options_time_idx on public.plan_options (plan_id, starts_at) where starts_at is not null;
create unique index plan_options_place_idx on public.plan_options (plan_id, lower(place)) where place is not null;

alter table public.plans
  add foreign key (confirmed_time, id) references public.plan_options (id, plan_id),
  add foreign key (confirmed_place, id) references public.plan_options (id, plan_id);

-- Who has answered. Kept apart from votes, so "nothing works for me" is still an answer.
create table public.plan_answers (
  plan_id      uuid not null,
  group_id     uuid not null,
  user_id      uuid not null references auth.users (id) on delete cascade,
  answered_at  timestamptz not null default now(),
  primary key (plan_id, user_id),
  foreign key (plan_id, group_id) references public.plans (id, group_id) on delete cascade
);

create table public.plan_votes (
  option_id  uuid not null,
  group_id   uuid not null,
  user_id    uuid not null references auth.users (id) on delete cascade,
  primary key (option_id, user_id),
  foreign key (option_id, group_id) references public.plan_options (id, group_id) on delete cascade
);

-- ---------------------------------------------------------------------------
-- Row Level Security: members read, nobody writes through the table API
-- ---------------------------------------------------------------------------

alter table public.plans        enable row level security;
alter table public.plan_options enable row level security;
alter table public.plan_answers enable row level security;
alter table public.plan_votes   enable row level security;

create policy plans_select on public.plans for select to authenticated using (public.is_member(group_id));
create policy plan_options_select on public.plan_options for select to authenticated using (public.is_member(group_id));
create policy plan_answers_select on public.plan_answers for select to authenticated using (public.is_member(group_id));
create policy plan_votes_select on public.plan_votes for select to authenticated using (public.is_member(group_id));

revoke all on public.plans, public.plan_options, public.plan_answers, public.plan_votes from anon, authenticated;
grant select on public.plans, public.plan_options, public.plan_answers, public.plan_votes to authenticated;

-- ---------------------------------------------------------------------------
-- create_plan: 1 to 10 future times, up to 10 places, and an optional voting deadline
-- ---------------------------------------------------------------------------

create or replace function public.create_plan(
  gid uuid, what text, times timestamptz[], places text[] default '{}', closes_at timestamptz default null)
returns uuid
language plpgsql volatile security definer set search_path = ''
as $$
declare
  new_id uuid;
begin
  if auth.uid() is null or not public.is_member(gid) then
    raise exception 'you are not a member of this group' using errcode = '42501';
  end if;
  if coalesce(cardinality(times), 0) not between 1 and 10 then
    raise exception 'a plan needs 1 to 10 times' using errcode = '22023';
  end if;
  if coalesce(cardinality(places), 0) > 10 then
    raise exception 'a plan can have at most 10 places' using errcode = '22023';
  end if;
  if exists (select 1 from unnest(times) t where t is null or t <= now() or t > now() + interval '1 year') then
    raise exception 'times must be within the next year' using errcode = '22023';
  end if;
  if closes_at <= now() or closes_at > (select min(t) from unnest(times) t) then
    raise exception 'voting must close before the first time' using errcode = '22023';
  end if;

  insert into public.plans (group_id, title, created_by, votes_close_at)
  values (gid, btrim(what), auth.uid(), closes_at)
  returning id into new_id;

  insert into public.plan_options (plan_id, group_id, starts_at) select new_id, gid, t from unnest(times) t;
  insert into public.plan_options (plan_id, group_id, place) select new_id, gid, btrim(p) from unnest(places) p;
  return new_id;
end;
$$;
revoke all on function public.create_plan(uuid, text, timestamptz[], text[], timestamptz) from public, anon;
grant execute on function public.create_plan(uuid, text, timestamptz[], text[], timestamptz) to authenticated;

-- ---------------------------------------------------------------------------
-- answer_plan: replaces your whole answer. An empty list means nothing works for you.
-- ---------------------------------------------------------------------------

create or replace function public.answer_plan(pid uuid, option_ids uuid[])
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  target public.plans;
begin
  -- The lock makes confirming wait for answers being saved, and the other way round.
  select * into target from public.plans p where p.id = pid for share;
  if target.id is null or not public.is_member(target.group_id) then
    raise exception 'plan not found' using errcode = 'P0002';
  end if;
  if target.cancelled_at is not null or target.confirmed_time is not null or target.votes_close_at <= now() then
    raise exception 'voting has closed' using errcode = '22023';
  end if;
  if exists (
    select 1 from unnest(option_ids) o
    where not exists (select 1 from public.plan_options po where po.id = o and po.plan_id = pid)
  ) then
    raise exception 'that option is not part of this plan' using errcode = '22023';
  end if;

  insert into public.plan_answers (plan_id, group_id, user_id) values (pid, target.group_id, auth.uid())
  on conflict (plan_id, user_id) do update set answered_at = now();

  delete from public.plan_votes v using public.plan_options po
  where v.option_id = po.id and po.plan_id = pid and v.user_id = auth.uid();
  insert into public.plan_votes (option_id, group_id, user_id)
  select distinct o, target.group_id, auth.uid() from unnest(option_ids) o;
end;
$$;
revoke all on function public.answer_plan(uuid, uuid[]) from public, anon;
grant execute on function public.answer_plan(uuid, uuid[]) to authenticated;

-- ---------------------------------------------------------------------------
-- confirm_plan and cancel_plan: the person who made the plan, or the group owner
-- ---------------------------------------------------------------------------

create or replace function public.confirm_plan(pid uuid, time_option uuid, place_option uuid default null)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  target public.plans;
begin
  select * into target from public.plans p where p.id = pid for update;
  if target.id is null or not public.is_member(target.group_id) then
    raise exception 'plan not found' using errcode = 'P0002';
  end if;
  if target.created_by <> auth.uid() and not public.is_owner(target.group_id) then
    raise exception 'only the person who made the plan or the group owner can confirm it' using errcode = '42501';
  end if;
  if target.cancelled_at is not null or target.confirmed_time is not null then
    raise exception 'this plan is already confirmed or cancelled' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.plan_options po where po.id = time_option and po.plan_id = pid and po.starts_at > now()
  ) then
    raise exception 'pick one of the plan''s upcoming times' using errcode = '22023';
  end if;
  if place_option is not null and not exists (
    select 1 from public.plan_options po where po.id = place_option and po.plan_id = pid and po.place is not null
  ) then
    raise exception 'pick one of the plan''s places' using errcode = '22023';
  end if;

  update public.plans set confirmed_time = time_option, confirmed_place = place_option where id = pid;
end;
$$;
revoke all on function public.confirm_plan(uuid, uuid, uuid) from public, anon;
grant execute on function public.confirm_plan(uuid, uuid, uuid) to authenticated;

create or replace function public.cancel_plan(pid uuid)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  target public.plans;
begin
  select * into target from public.plans p where p.id = pid for update;
  if target.id is null or not public.is_member(target.group_id) then
    raise exception 'plan not found' using errcode = 'P0002';
  end if;
  if target.created_by <> auth.uid() and not public.is_owner(target.group_id) then
    raise exception 'only the person who made the plan or the group owner can cancel it' using errcode = '42501';
  end if;
  update public.plans set cancelled_at = now() where id = pid and cancelled_at is null;
end;
$$;
revoke all on function public.cancel_plan(uuid) from public, anon;
grant execute on function public.cancel_plan(uuid) to authenticated;
