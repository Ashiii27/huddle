-- Huddle: profile pictures. See docs/adr/0016-files-follow-rows.md.
--
-- profiles.avatar_url has existed since the start and was never used. It now holds a path in a
-- private bucket. Whoever can read the profile can open the picture, and nobody else.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 512 * 1024, array['image/jpeg'])
on conflict (id) do nothing;

-- You can only point at a file in your own folder. Otherwise, pointing at someone else's would open it.
alter table public.profiles
  add constraint profiles_avatar_is_own check (avatar_url ~ ('^' || id::text || '/[0-9a-z]{8,40}\.jpg$'));
create index profiles_avatar_idx on public.profiles (avatar_url) where avatar_url is not null;

create or replace function public.can_upload_avatar(file text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select auth.uid() is not null
    and file ~ ('^' || auth.uid()::text || '/[0-9a-z]{8,40}\.jpg$')
    and (select count(*) from storage.objects o
         where o.bucket_id = 'avatars' and o.owner_id = auth.uid()::text and o.created_at > now() - interval '1 day') < 10;
$$;
revoke all on function public.can_upload_avatar(text) from public, anon;
grant execute on function public.can_upload_avatar(text) to authenticated;

create policy avatars_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and public.can_upload_avatar(name));
-- The subquery obeys the policy on profiles: yourself, and people you share a group with.
create policy avatars_read on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and exists (select 1 from public.profiles p where p.avatar_url = objects.name));

-- ---------------------------------------------------------------------------
-- take_dead_files: every file no row points to, in every bucket. For clean-photos only.
-- ---------------------------------------------------------------------------

create or replace function public.take_dead_files()
returns table (bucket text, file text)
language plpgsql volatile security definer set search_path = ''
as $$
begin
  return query select 'photos'::text, dead from public.take_dead_photos() dead;
  return query
    select o.bucket_id, o.name from storage.objects o
    where o.bucket_id = 'avatars' and o.created_at < now() - interval '1 hour'
      and not exists (select 1 from public.profiles p where p.avatar_url = o.name)
    order by o.created_at limit 1000;
end;
$$;
revoke all on function public.take_dead_files() from public, anon, authenticated;
grant execute on function public.take_dead_files() to service_role;
