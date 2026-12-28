-- Huddle: who's around. See docs/adr/0008-one-status-that-expires.md.
--
-- Each person has at most one status per group. It expires by itself, and setting a new one
-- replaces the old one, so there is no history of what anyone was up to.

create table public.statuses (
  id        uuid primary key default gen_random_uuid(),
  group_id  uuid not null references public.groups (id) on delete cascade,
  user_id   uuid not null references auth.users (id) on delete cascade,
  emoji     text not null check (char_length(emoji) between 1 and 16),
  words     text check (char_length(words) between 1 and 60),
  joinable  boolean not null,            -- an invitation ("up for chai"), not only a mood
  set_at    timestamptz not null default now(),
  ends_at   timestamptz not null,
  unique (group_id, user_id),
  unique (id, group_id),
  check (ends_at > set_at)
);

-- Who has said "I'm in". Goes away with the status it answers.
create table public.status_joins (
  status_id  uuid not null,
  group_id   uuid not null,
  user_id    uuid not null references auth.users (id) on delete cascade,
  joined_at  timestamptz not null default now(),
  primary key (status_id, user_id),
  -- group_id is repeated for RLS; the foreign key keeps it equal to the status's.
  foreign key (status_id, group_id) references public.statuses (id, group_id) on delete cascade
);

-- ---------------------------------------------------------------------------
-- Row Level Security: members read what's current, nobody writes through the table API
-- ---------------------------------------------------------------------------

alter table public.statuses     enable row level security;
alter table public.status_joins enable row level security;

create policy statuses_select on public.statuses for select to authenticated
  using (public.is_member(group_id) and ends_at > now());
-- The subquery obeys the policy above, so joins disappear when their status expires.
create policy status_joins_select on public.status_joins for select to authenticated
  using (public.is_member(group_id) and exists (select 1 from public.statuses s where s.id = status_id));

revoke all on public.statuses, public.status_joins from anon, authenticated;
grant select on public.statuses, public.status_joins to authenticated;

-- ---------------------------------------------------------------------------
-- set_status: replaces yours, and clears out the group's expired ones
-- ---------------------------------------------------------------------------

create or replace function public.set_status(gid uuid, icon text, what text, can_join boolean, hours integer)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not public.is_member(gid) then
    raise exception 'you are not a member of this group' using errcode = '42501';
  end if;
  if hours is null or hours not between 1 and 24 then
    raise exception 'a status lasts 1 to 24 hours' using errcode = '22023';
  end if;

  -- Locking your membership makes two taps at the same moment take turns.
  perform 1 from public.memberships m where m.group_id = gid and m.user_id = auth.uid() for update;
  delete from public.statuses s where s.group_id = gid and (s.user_id = auth.uid() or s.ends_at <= now());
  insert into public.statuses (group_id, user_id, emoji, words, joinable, ends_at)
  values (gid, auth.uid(), btrim(icon), nullif(btrim(what), ''), can_join, now() + hours * interval '1 hour');
end;
$$;
revoke all on function public.set_status(uuid, text, text, boolean, integer) from public, anon;
grant execute on function public.set_status(uuid, text, text, boolean, integer) to authenticated;

create or replace function public.clear_status(gid uuid)
returns void
language sql volatile security definer set search_path = ''
as $$
  delete from public.statuses s where s.group_id = gid and s.user_id = auth.uid() and public.is_member(gid);
$$;
revoke all on function public.clear_status(uuid) from public, anon;
grant execute on function public.clear_status(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- join_status: say you're in, or change your mind. Repeating either is a no-op.
-- ---------------------------------------------------------------------------

create or replace function public.join_status(sid uuid, joining boolean)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  target public.statuses;
begin
  select * into target from public.statuses s where s.id = sid and s.ends_at > now() for share;
  if target.id is null or not public.is_member(target.group_id) then
    raise exception 'that has ended' using errcode = 'P0002';
  end if;
  if not target.joinable or target.user_id = auth.uid() then
    raise exception 'there is nothing to join' using errcode = '22023';
  end if;

  if joining then
    insert into public.status_joins (status_id, group_id, user_id) values (sid, target.group_id, auth.uid())
    on conflict do nothing;
  else
    delete from public.status_joins j where j.status_id = sid and j.user_id = auth.uid();
  end if;
end;
$$;
revoke all on function public.join_status(uuid, boolean) from public, anon;
grant execute on function public.join_status(uuid, boolean) to authenticated;
