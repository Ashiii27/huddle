-- Huddle: photos that disappear after 24 hours. See docs/adr/0013-photos-that-disappear.md.
--
-- The file lives in a private storage bucket. A row here is what makes it visible: no row, or an
-- expired one, and nobody can open the file. The clean-photos function then deletes it for good.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 2 * 1024 * 1024, array['image/jpeg'])
on conflict (id) do nothing;

create table public.photos (
  id          uuid primary key default gen_random_uuid(),
  group_id    uuid not null references public.groups (id) on delete cascade,
  author      uuid not null references auth.users (id) on delete cascade,
  path        text not null unique,      -- <group>/<author>/<random>.jpg in the bucket
  caption     text check (char_length(caption) between 1 and 140),
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default now() + interval '24 hours',
  unique (id, group_id)
);
create index photos_group_time_idx on public.photos (group_id, created_at desc);

alter table public.photos enable row level security;
create policy photos_select on public.photos for select to authenticated
  using (public.is_member(group_id) and expires_at > now());
revoke all on public.photos from anon, authenticated;
grant select on public.photos to authenticated;

-- ---------------------------------------------------------------------------
-- The bucket: upload into your own folder, read what the table lets you see
-- ---------------------------------------------------------------------------

create or replace function public.can_upload_photo(file text)
returns boolean
language plpgsql stable security definer set search_path = ''
as $$
begin
  -- Checked first, so the casts below can't fail on an odd name.
  if file !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-z]{8,40}\.jpg$' then
    return false;
  end if;
  return split_part(file, '/', 2) = auth.uid()::text
    and public.is_member(split_part(file, '/', 1)::uuid)
    -- Storage is limited, so one person can't fill it: 30 files a day.
    and (select count(*) from storage.objects o
         where o.bucket_id = 'photos' and o.owner_id = auth.uid()::text and o.created_at > now() - interval '1 day') < 30;
end;
$$;
revoke all on function public.can_upload_photo(text) from public, anon;
grant execute on function public.can_upload_photo(text) to authenticated;

create policy photos_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and public.can_upload_photo(name));
-- The subquery obeys the policy on photos: members only, and only until it expires.
create policy photos_read on storage.objects for select to authenticated
  using (bucket_id = 'photos' and exists (select 1 from public.photos p where p.path = objects.name));

-- ---------------------------------------------------------------------------
-- add_photo: shows a file you've just uploaded to the group
-- ---------------------------------------------------------------------------

create or replace function public.add_photo(gid uuid, file text, words text)
returns uuid
language plpgsql volatile security definer set search_path = ''
as $$
declare
  new_id uuid;
begin
  if auth.uid() is null or not public.is_member(gid) then
    raise exception 'you are not a member of this group' using errcode = '42501';
  end if;
  if file is null or file not like gid::text || '/' || auth.uid()::text || '/%' or not exists (
    select 1 from storage.objects o where o.bucket_id = 'photos' and o.name = file and o.owner_id = auth.uid()::text
  ) then
    raise exception 'upload the photo first' using errcode = '22023';
  end if;
  insert into public.photos (group_id, author, path, caption) values (gid, auth.uid(), file, nullif(btrim(words), ''))
  returning id into new_id;
  return new_id;
end;
$$;
revoke all on function public.add_photo(uuid, text, text) from public, anon;
grant execute on function public.add_photo(uuid, text, text) to authenticated;

-- Nobody can open the file from this moment. clean-photos deletes it within a couple of hours.
create or replace function public.delete_photo(pid uuid)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  target public.photos;
begin
  select * into target from public.photos p where p.id = pid and p.expires_at > now() for update;
  if target.id is null or not public.is_member(target.group_id) then
    raise exception 'photo not found' using errcode = 'P0002';
  end if;
  if target.author <> auth.uid() and not public.is_owner(target.group_id) then
    raise exception 'only the person who shared a photo or the group owner can delete it' using errcode = '42501';
  end if;
  delete from public.photos p where p.id = pid;
end;
$$;
revoke all on function public.delete_photo(uuid) from public, anon;
grant execute on function public.delete_photo(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- take_dead_photos: for the clean-photos function only. Removes expired rows, then names every
-- file no row points to: expired, deleted, its group gone, or uploaded and never shared. The hour
-- protects a photo that is being shared right now.
-- ---------------------------------------------------------------------------

create or replace function public.take_dead_photos()
returns setof text
language plpgsql volatile security definer set search_path = ''
as $$
begin
  delete from public.photos p where p.expires_at <= now();
  return query
    select o.name from storage.objects o
    where o.bucket_id = 'photos' and o.created_at < now() - interval '1 hour'
      and not exists (select 1 from public.photos p where p.path = o.name)
    order by o.created_at limit 1000;
end;
$$;
revoke all on function public.take_dead_photos() from public, anon, authenticated;
grant execute on function public.take_dead_photos() to service_role;

-- ---------------------------------------------------------------------------
-- Comments and reactions can be on a photo, and disappear with it
-- ---------------------------------------------------------------------------

alter table public.comments
  add column photo_id uuid,
  add constraint comments_photo_fkey foreign key (photo_id, group_id) references public.photos (id, group_id) on delete cascade,
  drop constraint comments_one_target,
  add constraint comments_one_target check (num_nonnulls(plan_id, expense_id, post_id, photo_id) = 1);
create index comments_photo_idx on public.comments (photo_id, created_at) where photo_id is not null;
drop policy comments_select on public.comments;
create policy comments_select on public.comments for select to authenticated
  using (public.is_member(group_id) and (photo_id is null or exists (select 1 from public.photos p where p.id = photo_id)));

alter table public.reactions
  add column photo_id uuid,
  add constraint reactions_photo_fkey foreign key (photo_id, group_id) references public.photos (id, group_id) on delete cascade,
  add constraint reactions_photo_once unique (photo_id, user_id),
  drop constraint reactions_one_target,
  add constraint reactions_one_target check (num_nonnulls(post_id, comment_id, status_id, photo_id) = 1);
drop policy reactions_select on public.reactions;
create policy reactions_select on public.reactions for select to authenticated
  using (
    public.is_member(group_id)
    and (status_id is null or exists (select 1 from public.statuses s where s.id = status_id))
    and (photo_id is null or exists (select 1 from public.photos p where p.id = photo_id))
    and (comment_id is null or exists (select 1 from public.comments c where c.id = comment_id))
  );

-- As in 20261228030000_spaces.sql: a new parameter means a new function, and older calls still fit it.
drop function public.add_comment(text, uuid, uuid, uuid, uuid);
create function public.add_comment(
  words text, on_plan uuid default null, on_expense uuid default null, reply_to uuid default null,
  on_post uuid default null, on_photo uuid default null)
returns uuid
language plpgsql volatile security definer set search_path = ''
as $$
declare
  gid uuid;
  new_id uuid;
begin
  if num_nonnulls(on_plan, on_expense, on_post, on_photo) <> 1 then
    raise exception 'comment on one plan, expense, post or photo' using errcode = '22023';
  end if;

  if on_plan is not null then
    select p.group_id into gid from public.plans p where p.id = on_plan and p.cancelled_at is null;
  elsif on_expense is not null then
    select e.group_id into gid from public.expenses e where e.id = on_expense and e.deleted_at is null;
  elsif on_post is not null then
    select t.group_id into gid from public.posts t where t.id = on_post;
  else
    select f.group_id into gid from public.photos f where f.id = on_photo and f.expires_at > now();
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
      and c.post_id is not distinct from on_post and c.photo_id is not distinct from on_photo
    for share;
    if not found then
      raise exception 'that comment can''t be replied to' using errcode = '22023';
    end if;
  end if;

  insert into public.comments (group_id, plan_id, expense_id, post_id, photo_id, parent_id, author, body)
  values (gid, on_plan, on_expense, on_post, on_photo, reply_to, auth.uid(), coalesce(btrim(words), ''))
  returning id into new_id;
  return new_id;
end;
$$;
revoke all on function public.add_comment(text, uuid, uuid, uuid, uuid, uuid) from public, anon;
grant execute on function public.add_comment(text, uuid, uuid, uuid, uuid, uuid) to authenticated;

drop function public.react(text, uuid, uuid, uuid);
create function public.react(
  icon text, on_post uuid default null, on_comment uuid default null, on_status uuid default null, on_photo uuid default null)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  gid uuid;
begin
  if num_nonnulls(on_post, on_comment, on_status, on_photo) <> 1 then
    raise exception 'react to one post, comment, status or photo' using errcode = '22023';
  end if;

  if on_post is not null then
    select p.group_id into gid from public.posts p where p.id = on_post;
  elsif on_comment is not null then
    select c.group_id into gid from public.comments c where c.id = on_comment and c.deleted_at is null
      and (c.photo_id is null or exists (select 1 from public.photos f where f.id = c.photo_id and f.expires_at > now()));
  elsif on_status is not null then
    select s.group_id into gid from public.statuses s where s.id = on_status and s.ends_at > now();
  else
    select f.group_id into gid from public.photos f where f.id = on_photo and f.expires_at > now();
  end if;
  -- Same answer for "doesn't exist" and "not your group", so ids can't be probed.
  if gid is null or not public.is_member(gid) then
    raise exception 'there is nothing here to react to' using errcode = 'P0002';
  end if;

  -- Locking your membership makes two taps at the same moment take turns.
  perform 1 from public.memberships m where m.group_id = gid and m.user_id = auth.uid() for update;
  delete from public.reactions r
  where r.user_id = auth.uid()
    and (r.post_id = on_post or r.comment_id = on_comment or r.status_id = on_status or r.photo_id = on_photo);
  if icon is not null then
    insert into public.reactions (group_id, post_id, comment_id, status_id, photo_id, user_id, emoji)
    values (gid, on_post, on_comment, on_status, on_photo, auth.uid(), icon);
  end if;
end;
$$;
revoke all on function public.react(text, uuid, uuid, uuid, uuid) from public, anon;
grant execute on function public.react(text, uuid, uuid, uuid, uuid) to authenticated;
