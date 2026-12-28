-- Huddle: quick polls. See docs/adr/0009-quick-polls.md.

create table public.polls (
  id          uuid primary key default gen_random_uuid(),
  group_id    uuid not null references public.groups (id) on delete cascade,
  question    text not null check (char_length(question) between 1 and 120),
  created_by  uuid not null references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  closes_at   timestamptz not null,
  unique (id, group_id)
);
create index polls_group_time_idx on public.polls (group_id, created_at desc);

create table public.poll_options (
  id        uuid primary key default gen_random_uuid(),
  poll_id   uuid not null,
  group_id  uuid not null,
  position  smallint not null,           -- the order they were typed in
  label     text not null check (char_length(label) between 1 and 60),
  unique (id, poll_id),
  -- group_id is repeated for RLS; the foreign keys keep it equal to the poll's.
  foreign key (poll_id, group_id) references public.polls (id, group_id) on delete cascade
);
create unique index poll_options_label_idx on public.poll_options (poll_id, lower(label));

create table public.poll_votes (
  poll_id    uuid not null,
  group_id   uuid not null,
  option_id  uuid not null,
  user_id    uuid not null references auth.users (id) on delete cascade,
  primary key (poll_id, user_id),        -- one vote each
  foreign key (poll_id, group_id) references public.polls (id, group_id) on delete cascade,
  foreign key (option_id, poll_id) references public.poll_options (id, poll_id) on delete cascade
);

alter table public.polls        enable row level security;
alter table public.poll_options enable row level security;
alter table public.poll_votes   enable row level security;

create policy polls_select on public.polls for select to authenticated using (public.is_member(group_id));
create policy poll_options_select on public.poll_options for select to authenticated using (public.is_member(group_id));
create policy poll_votes_select on public.poll_votes for select to authenticated using (public.is_member(group_id));

revoke all on public.polls, public.poll_options, public.poll_votes from anon, authenticated;
grant select on public.polls, public.poll_options, public.poll_votes to authenticated;

-- ---------------------------------------------------------------------------
-- create_poll: a question with 2 to 6 choices, open for 1 to 7 days
-- ---------------------------------------------------------------------------

create or replace function public.create_poll(gid uuid, what text, choices text[], days integer default 1)
returns uuid
language plpgsql volatile security definer set search_path = ''
as $$
declare
  new_id uuid;
begin
  if auth.uid() is null or not public.is_member(gid) then
    raise exception 'you are not a member of this group' using errcode = '42501';
  end if;
  if coalesce(cardinality(choices), 0) not between 2 and 6 then
    raise exception 'a poll needs 2 to 6 choices' using errcode = '22023';
  end if;
  if days is null or days not between 1 and 7 then
    raise exception 'a poll is open for 1 to 7 days' using errcode = '22023';
  end if;

  insert into public.polls (group_id, question, created_by, closes_at)
  values (gid, btrim(what), auth.uid(), now() + days * interval '1 day')
  returning id into new_id;
  insert into public.poll_options (poll_id, group_id, position, label)
  select new_id, gid, c.position, btrim(c.label) from unnest(choices) with ordinality c(label, position);
  return new_id;
end;
$$;
revoke all on function public.create_poll(uuid, text, text[], integer) from public, anon;
grant execute on function public.create_poll(uuid, text, text[], integer) to authenticated;

-- ---------------------------------------------------------------------------
-- vote_poll: choosing replaces your vote. A null choice takes it back.
-- ---------------------------------------------------------------------------

create or replace function public.vote_poll(pid uuid, choice uuid)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  target public.polls;
begin
  select * into target from public.polls p where p.id = pid for share;
  if target.id is null or not public.is_member(target.group_id) then
    raise exception 'poll not found' using errcode = 'P0002';
  end if;
  if target.closes_at <= now() then
    raise exception 'this poll has closed' using errcode = '22023';
  end if;

  if choice is null then
    delete from public.poll_votes v where v.poll_id = pid and v.user_id = auth.uid();
    return;
  end if;
  if not exists (select 1 from public.poll_options o where o.id = choice and o.poll_id = pid) then
    raise exception 'that choice is not part of this poll' using errcode = '22023';
  end if;
  insert into public.poll_votes (poll_id, group_id, option_id, user_id)
  values (pid, target.group_id, choice, auth.uid())
  on conflict (poll_id, user_id) do update set option_id = excluded.option_id;
end;
$$;
revoke all on function public.vote_poll(uuid, uuid) from public, anon;
grant execute on function public.vote_poll(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- delete_poll: whoever asked, or the group owner. Its votes go with it.
-- ---------------------------------------------------------------------------

create or replace function public.delete_poll(pid uuid)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  target public.polls;
begin
  select * into target from public.polls p where p.id = pid for update;
  if target.id is null or not public.is_member(target.group_id) then
    raise exception 'poll not found' using errcode = 'P0002';
  end if;
  if target.created_by <> auth.uid() and not public.is_owner(target.group_id) then
    raise exception 'only the person who asked or the group owner can delete a poll' using errcode = '42501';
  end if;
  delete from public.polls p where p.id = pid;
end;
$$;
revoke all on function public.delete_poll(uuid) from public, anon;
grant execute on function public.delete_poll(uuid) to authenticated;
