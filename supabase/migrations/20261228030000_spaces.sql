-- Huddle: spaces, posts, and comments on posts. See docs/adr/0010-spaces.md.

create table public.spaces (
  id          uuid primary key default gen_random_uuid(),
  group_id    uuid not null references public.groups (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 40),
  emoji       text not null check (char_length(emoji) between 1 and 16),
  created_by  uuid not null references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  unique (id, group_id)
);
create unique index spaces_name_idx on public.spaces (group_id, lower(name));

create table public.posts (
  id          uuid primary key default gen_random_uuid(),
  space_id    uuid not null,
  group_id    uuid not null,
  author      uuid not null references auth.users (id) on delete cascade,
  body        text not null check (char_length(body) between 1 and 1000),
  created_at  timestamptz not null default now(),
  unique (id, group_id),
  -- group_id is repeated for RLS; the foreign key keeps it equal to the space's.
  foreign key (space_id, group_id) references public.spaces (id, group_id) on delete cascade
);
create index posts_space_time_idx on public.posts (space_id, created_at desc);
create index posts_group_time_idx on public.posts (group_id, created_at desc);

alter table public.spaces enable row level security;
alter table public.posts  enable row level security;
create policy spaces_select on public.spaces for select to authenticated using (public.is_member(group_id));
create policy posts_select on public.posts for select to authenticated using (public.is_member(group_id));
revoke all on public.spaces, public.posts from anon, authenticated;
grant select on public.spaces, public.posts to authenticated;

-- ---------------------------------------------------------------------------
-- Comments can now be on a post, too
-- ---------------------------------------------------------------------------

alter table public.comments
  add column post_id uuid,
  add constraint comments_post_fkey foreign key (post_id, group_id) references public.posts (id, group_id) on delete cascade,
  drop constraint comments_check,
  add constraint comments_one_target check (num_nonnulls(plan_id, expense_id, post_id) = 1);
create index comments_post_idx on public.comments (post_id, created_at) where post_id is not null;

-- A new parameter makes a new function, so the old one has to go. Calls that don't mention
-- on_post keep working, which matters while the previous website is still open in a browser.
drop function public.add_comment(text, uuid, uuid, uuid);
create function public.add_comment(
  words text, on_plan uuid default null, on_expense uuid default null, reply_to uuid default null, on_post uuid default null)
returns uuid
language plpgsql volatile security definer set search_path = ''
as $$
declare
  gid uuid;
  new_id uuid;
begin
  if num_nonnulls(on_plan, on_expense, on_post) <> 1 then
    raise exception 'comment on one plan, expense or post' using errcode = '22023';
  end if;

  if on_plan is not null then
    select p.group_id into gid from public.plans p where p.id = on_plan and p.cancelled_at is null;
  elsif on_expense is not null then
    select e.group_id into gid from public.expenses e where e.id = on_expense and e.deleted_at is null;
  else
    select t.group_id into gid from public.posts t where t.id = on_post;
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
      and c.post_id is not distinct from on_post
    for share;
    if not found then
      raise exception 'that comment can''t be replied to' using errcode = '22023';
    end if;
  end if;

  insert into public.comments (group_id, plan_id, expense_id, post_id, parent_id, author, body)
  values (gid, on_plan, on_expense, on_post, reply_to, auth.uid(), coalesce(btrim(words), ''))
  returning id into new_id;
  return new_id;
end;
$$;
revoke all on function public.add_comment(text, uuid, uuid, uuid, uuid) from public, anon;
grant execute on function public.add_comment(text, uuid, uuid, uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Spaces: any member can open one, up to 12 per group
-- ---------------------------------------------------------------------------

create or replace function public.create_space(gid uuid, what text, icon text)
returns uuid
language plpgsql volatile security definer set search_path = ''
as $$
declare
  new_id uuid;
begin
  if auth.uid() is null or not public.is_member(gid) then
    raise exception 'you are not a member of this group' using errcode = '42501';
  end if;
  -- Two people opening the 12th at the same moment take turns.
  perform 1 from public.groups g where g.id = gid for no key update;
  if (select count(*) from public.spaces s where s.group_id = gid) >= 12 then
    raise exception 'a group can have 12 spaces' using errcode = '22023';
  end if;
  insert into public.spaces (group_id, name, emoji, created_by) values (gid, btrim(what), btrim(icon), auth.uid())
  returning id into new_id;
  return new_id;
exception when unique_violation then
  raise exception 'there is already a space with that name' using errcode = '23505';
end;
$$;
revoke all on function public.create_space(uuid, text, text) from public, anon;
grant execute on function public.create_space(uuid, text, text) to authenticated;

-- Deleting a space takes everyone's posts with it, so once it has any, only the owner can.
create or replace function public.delete_space(sid uuid)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  target public.spaces;
begin
  select * into target from public.spaces s where s.id = sid for update;
  if target.id is null or not public.is_member(target.group_id) then
    raise exception 'space not found' using errcode = 'P0002';
  end if;
  if not public.is_owner(target.group_id)
    and (target.created_by <> auth.uid() or exists (select 1 from public.posts p where p.space_id = sid)) then
    raise exception 'only the group owner can delete a space with posts in it' using errcode = '42501';
  end if;
  delete from public.spaces s where s.id = sid;
end;
$$;
revoke all on function public.delete_space(uuid) from public, anon;
grant execute on function public.delete_space(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Posts
-- ---------------------------------------------------------------------------

create or replace function public.add_post(sid uuid, words text)
returns uuid
language plpgsql volatile security definer set search_path = ''
as $$
declare
  gid uuid;
  new_id uuid;
begin
  select s.group_id into gid from public.spaces s where s.id = sid;
  if gid is null or not public.is_member(gid) then
    raise exception 'space not found' using errcode = 'P0002';
  end if;
  insert into public.posts (space_id, group_id, author, body) values (sid, gid, auth.uid(), coalesce(btrim(words), ''))
  returning id into new_id;
  return new_id;
end;
$$;
revoke all on function public.add_post(uuid, text) from public, anon;
grant execute on function public.add_post(uuid, text) to authenticated;

create or replace function public.delete_post(pid uuid)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  target public.posts;
begin
  select * into target from public.posts p where p.id = pid for update;
  if target.id is null or not public.is_member(target.group_id) then
    raise exception 'post not found' using errcode = 'P0002';
  end if;
  if target.author <> auth.uid() and not public.is_owner(target.group_id) then
    raise exception 'only the person who wrote a post or the group owner can delete it' using errcode = '42501';
  end if;
  delete from public.posts p where p.id = pid;
end;
$$;
revoke all on function public.delete_post(uuid) from public, anon;
grant execute on function public.delete_post(uuid) to authenticated;
