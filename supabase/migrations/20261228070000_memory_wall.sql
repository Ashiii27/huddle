-- Huddle: the Memory Wall, and photos on past plans. See docs/adr/0014-memory-wall.md.
--
-- A kept photo expires at 'infinity', a real value in Postgres that is later than every date. So
-- every rule and function that asks "expires_at > now()" already does the right thing.

alter table public.photos
  add column plan_id uuid,
  add constraint photos_plan_fkey foreign key (plan_id, group_id) references public.plans (id, group_id) on delete cascade;
create index photos_plan_idx on public.photos (plan_id, created_at) where plan_id is not null;
create index photos_kept_idx on public.photos (group_id, created_at desc) where expires_at = 'infinity';

-- Storage is limited, so each group can keep 1000. Locks the group so two people can't both take the last place.
create or replace function public.check_wall_space(gid uuid)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
begin
  perform 1 from public.groups g where g.id = gid for no key update;
  if (select count(*) from public.photos p where p.group_id = gid and p.expires_at = 'infinity') >= 1000 then
    raise exception 'the Memory Wall is full. Delete a photo to make room' using errcode = '22023';
  end if;
end;
$$;
revoke all on function public.check_wall_space(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- keep_photo: only whoever shared it. Everyone else posted expecting theirs to disappear.
-- ---------------------------------------------------------------------------

create or replace function public.keep_photo(pid uuid)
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
  if target.author <> auth.uid() then
    raise exception 'only the person who shared a photo can keep it' using errcode = '42501';
  end if;
  if target.expires_at = 'infinity' then
    return;
  end if;
  perform public.check_wall_space(target.group_id);
  update public.photos set expires_at = 'infinity' where id = pid;
end;
$$;
revoke all on function public.keep_photo(uuid) from public, anon;
grant execute on function public.keep_photo(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- add_photo can now attach to a plan that has happened. Those are kept from the start.
-- A new parameter means a new function, and older calls still fit it.
-- ---------------------------------------------------------------------------

drop function public.add_photo(uuid, text, text);
create function public.add_photo(gid uuid, file text, words text, on_plan uuid default null)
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
  if on_plan is not null then
    if not exists (
      select 1 from public.plans p join public.plan_options t on t.id = p.confirmed_time
      where p.id = on_plan and p.group_id = gid and p.cancelled_at is null and t.starts_at <= now()
    ) then
      raise exception 'photos can be added once the plan has started' using errcode = '22023';
    end if;
    perform public.check_wall_space(gid);
  end if;

  insert into public.photos (group_id, author, path, caption, plan_id, expires_at)
  values (gid, auth.uid(), file, nullif(btrim(words), ''), on_plan,
    case when on_plan is null then now() + interval '24 hours' else 'infinity' end)
  returning id into new_id;
  return new_id;
end;
$$;
revoke all on function public.add_photo(uuid, text, text, uuid) from public, anon;
grant execute on function public.add_photo(uuid, text, text, uuid) to authenticated;
