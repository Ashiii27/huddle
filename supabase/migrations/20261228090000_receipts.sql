-- Huddle: a receipt photo on an expense. See docs/adr/0016-files-follow-rows.md.
--
-- The file is private. expenses.receipt points to it, and whoever can read the expense can open it,
-- until the receipt is removed or the expense deleted.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 2 * 1024 * 1024, array['image/jpeg'])
on conflict (id) do nothing;

alter table public.expenses add column receipt text;   -- <group>/<who uploaded>/<random>.jpg
create unique index expenses_receipt_idx on public.expenses (receipt) where receipt is not null;

create or replace function public.can_upload_receipt(file text)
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
    and (select count(*) from storage.objects o
         where o.bucket_id = 'receipts' and o.owner_id = auth.uid()::text and o.created_at > now() - interval '1 day') < 30;
end;
$$;
revoke all on function public.can_upload_receipt(text) from public, anon;
grant execute on function public.can_upload_receipt(text) to authenticated;

create policy receipts_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and public.can_upload_receipt(name));
-- The subquery obeys the policy on expenses: members only.
create policy receipts_read on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and exists (
    select 1 from public.expenses e where e.receipt = objects.name and e.deleted_at is null));

-- ---------------------------------------------------------------------------
-- set_receipt: points an expense at a file you've just uploaded, or at nothing. Whoever added the
-- expense, whoever paid, or the group owner. The amount can't change, so the record stays honest.
-- ---------------------------------------------------------------------------

create or replace function public.set_receipt(eid uuid, file text)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  target public.expenses;
begin
  select * into target from public.expenses e where e.id = eid and e.deleted_at is null for update;
  -- Same answer for "doesn't exist" and "not your group", so ids can't be probed.
  if target.id is null or not public.is_member(target.group_id) then
    raise exception 'expense not found' using errcode = 'P0002';
  end if;
  if auth.uid() not in (target.created_by, target.paid_by) and not public.is_owner(target.group_id) then
    raise exception 'only whoever added or paid the expense, or the group owner, can change its receipt' using errcode = '42501';
  end if;

  if file is not null then
    if file not like target.group_id::text || '/' || auth.uid()::text || '/%' or not exists (
      select 1 from storage.objects o where o.bucket_id = 'receipts' and o.name = file and o.owner_id = auth.uid()::text
    ) then
      raise exception 'upload the receipt first' using errcode = '22023';
    end if;
    -- Storage is limited, so each group can have 500. The lock stops two people both taking the last place.
    perform 1 from public.groups g where g.id = target.group_id for no key update;
    if target.receipt is null and (
      select count(*) from public.expenses e
      where e.group_id = target.group_id and e.receipt is not null and e.deleted_at is null) >= 500 then
      raise exception 'this group has 500 receipts, the most it can keep. Remove one to make room' using errcode = '22023';
    end if;
  end if;

  update public.expenses e set receipt = file where e.id = eid;
end;
$$;
revoke all on function public.set_receipt(uuid, text) from public, anon;
grant execute on function public.set_receipt(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- take_dead_files, now with receipts: removed, replaced, or their expense deleted
-- ---------------------------------------------------------------------------

create or replace function public.take_dead_files()
returns table (bucket text, file text)
language plpgsql volatile security definer set search_path = ''
as $$
begin
  return query select 'photos'::text, dead from public.take_dead_photos() dead;
  return query
    select o.bucket_id, o.name from storage.objects o
    where o.bucket_id in ('avatars', 'receipts') and o.created_at < now() - interval '1 hour'
      and not exists (select 1 from public.profiles p where o.bucket_id = 'avatars' and p.avatar_url = o.name)
      and not exists (select 1 from public.expenses e where o.bucket_id = 'receipts' and e.receipt = o.name and e.deleted_at is null)
    order by o.created_at limit 1000;
end;
$$;
