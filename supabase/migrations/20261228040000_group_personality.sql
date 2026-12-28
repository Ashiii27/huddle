-- Huddle: nicknames, fun titles and the group banner. See docs/adr/0011-group-personality.md.

alter table public.memberships
  add column nickname text check (char_length(nickname) between 1 and 30),
  add column title    text check (char_length(title) between 1 and 40);

alter table public.groups
  add column motto text check (char_length(motto) between 1 and 80);

-- Owners could already edit their group, but on every column. Now only on how it looks: changing
-- created_by, for example, would let an outsider read the group.
revoke update on public.groups from authenticated, anon;
grant update (name, emoji, color, motto) on public.groups to authenticated;

-- ---------------------------------------------------------------------------
-- name_member: any member can name any member, themselves included. Blank removes it.
-- ---------------------------------------------------------------------------

create or replace function public.name_member(gid uuid, who uuid, nick text, fun_title text)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  new_nick text := nullif(btrim(nick), '');
begin
  if auth.uid() is null or not public.is_member(gid) then
    raise exception 'you are not a member of this group' using errcode = '42501';
  end if;
  -- Two people picking the same nickname at the same moment take turns.
  perform 1 from public.groups g where g.id = gid for no key update;

  -- Nobody may be shown under someone else's name: these names appear next to money.
  if exists (
    select 1 from public.memberships m join public.profiles p on p.id = m.user_id
    where m.group_id = gid and m.user_id <> who and m.left_at is null
      and lower(new_nick) in (lower(btrim(p.name)), lower(m.nickname))
  ) then
    raise exception 'someone else in the group already goes by that name' using errcode = '23505';
  end if;

  update public.memberships m set nickname = new_nick, title = nullif(btrim(fun_title), '')
  where m.group_id = gid and m.user_id = who and m.left_at is null;
  if not found then
    raise exception 'that person is not in this group' using errcode = 'P0002';
  end if;
end;
$$;
revoke all on function public.name_member(uuid, uuid, text, text) from public, anon;
grant execute on function public.name_member(uuid, uuid, text, text) to authenticated;
