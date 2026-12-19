-- Huddle: invite links. Owners mint codes, anyone signed in can preview or redeem one.
--
-- Design (see docs/adr/0002-invites-as-database-functions.md):
-- * Codes are 128 random bits, base32 encoded (26 chars). Only sha256(code) is stored.
-- * The plain code is returned once, to the owner who created it, and never again.
-- * Preview and redeem are security definer functions, so a stranger never needs table access.
-- * Failed lookups are counted per user; more than 10 in an hour locks preview and redeem
--   for that user until the hour passes, which makes guessing hopeless even at 26 chars.

-- ---------------------------------------------------------------------------
-- Rate limiting
-- ---------------------------------------------------------------------------

create table public.invite_attempts (
  id            bigint generated always as identity primary key,
  user_id       uuid not null references auth.users (id) on delete cascade,
  attempted_at  timestamptz not null default now()
);
create index invite_attempts_user_time_idx on public.invite_attempts (user_id, attempted_at desc);

-- Only the functions below read or write this table: RLS on, no policies, no grants.
alter table public.invite_attempts enable row level security;
revoke all on public.invite_attempts from anon, authenticated;

create or replace function public.invite_rate_limited(uid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select count(*) >= 10 from public.invite_attempts a
  where a.user_id = uid and a.attempted_at > now() - interval '1 hour';
$$;
revoke all on function public.invite_rate_limited(uuid) from public, anon, authenticated;

-- Normalise what people paste: drop spaces and dashes, upper-case.
create or replace function public.invite_code_hash(code text)
returns text
language sql immutable set search_path = ''
as $$
  select encode(sha256(convert_to(upper(regexp_replace(coalesce(code, ''), '[\s-]', '', 'g')), 'UTF8')), 'hex');
$$;
revoke all on function public.invite_code_hash(text) from public, anon, authenticated;

-- RFC 4648 base32 without padding: 16 bytes -> 26 characters.
create or replace function public.base32_encode(data bytea)
returns text
language plpgsql immutable set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  out text := '';
  buffer int := 0;
  bits int := 0;
  i int;
begin
  for i in 0 .. length(data) - 1 loop
    buffer := ((buffer << 8) | get_byte(data, i)) & 4095;
    bits := bits + 8;
    while bits >= 5 loop
      out := out || substr(alphabet, ((buffer >> (bits - 5)) & 31) + 1, 1);
      bits := bits - 5;
    end loop;
  end loop;
  if bits > 0 then
    out := out || substr(alphabet, ((buffer << (5 - bits)) & 31) + 1, 1);
  end if;
  return out;
end;
$$;
revoke all on function public.base32_encode(bytea) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- create_invite: owner only. Returns the plain code once.
-- ---------------------------------------------------------------------------

create or replace function public.create_invite(gid uuid, max_uses int default 10, valid_days int default 7)
returns table (invite_id uuid, code text, expires_at timestamptz)
language plpgsql volatile security definer set search_path = ''
as $$
declare
  new_code text;
  new_id uuid;
  new_expiry timestamptz;
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if not public.is_owner(gid) then
    raise exception 'only the group owner can create invites' using errcode = '42501';
  end if;
  if valid_days not between 1 and 30 then
    raise exception 'valid_days must be between 1 and 30' using errcode = '22023';
  end if;

  new_code := public.base32_encode(extensions.gen_random_bytes(16));
  insert into public.invites (group_id, code_hash, expires_at, max_uses, created_by)
  values (gid, public.invite_code_hash(new_code), now() + make_interval(days => valid_days), max_uses, auth.uid())
  returning id, invites.expires_at into new_id, new_expiry;

  return query select new_id, new_code, new_expiry;
end;
$$;
revoke all on function public.create_invite(uuid, int, int) from public, anon;
grant execute on function public.create_invite(uuid, int, int) to authenticated;

-- ---------------------------------------------------------------------------
-- Shared lookup used by preview and redeem.
-- status: ok | invalid | expired | revoked | full | rate_limited
-- ---------------------------------------------------------------------------

create or replace function public.lookup_invite(code text, for_update boolean)
returns table (status text, invite_id uuid, group_id uuid)
language plpgsql volatile security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  inv public.invites;
begin
  if public.invite_rate_limited(uid) then
    return query select 'rate_limited'::text, null::uuid, null::uuid;
    return;
  end if;

  if for_update then
    select * into inv from public.invites i where i.code_hash = public.invite_code_hash(code) for update;
  else
    select * into inv from public.invites i where i.code_hash = public.invite_code_hash(code);
  end if;

  if inv.id is null then
    insert into public.invite_attempts (user_id) values (uid);
    return query select 'invalid'::text, null::uuid, null::uuid;
  elsif inv.revoked_at is not null then
    return query select 'revoked'::text, inv.id, null::uuid;
  elsif inv.expires_at <= now() then
    return query select 'expired'::text, inv.id, null::uuid;
  elsif inv.uses >= inv.max_uses then
    return query select 'full'::text, inv.id, null::uuid;
  else
    return query select 'ok'::text, inv.id, inv.group_id;
  end if;
end;
$$;
revoke all on function public.lookup_invite(text, boolean) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- preview_invite: what the join screen shows before you tap Join.
-- Reveals only the group's name, emoji, colour and size, and only for a valid code.
-- ---------------------------------------------------------------------------

create or replace function public.preview_invite(code text)
returns table (status text, group_id uuid, name text, emoji text, color text, member_count int, already_member boolean)
language plpgsql volatile security definer set search_path = ''
as $$
declare
  found record;
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  select * into found from public.lookup_invite(code, false);
  if found.status <> 'ok' then
    return query select found.status, null::uuid, null::text, null::text, null::text, null::int, null::boolean;
    return;
  end if;

  return query
    select 'ok'::text, g.id, g.name, g.emoji, g.color,
      (select count(*)::int from public.memberships m where m.group_id = g.id and m.left_at is null),
      public.is_member(g.id)
    from public.groups g where g.id = found.group_id;
end;
$$;
revoke all on function public.preview_invite(text) from public, anon;
grant execute on function public.preview_invite(text) to authenticated;

-- ---------------------------------------------------------------------------
-- redeem_invite: join the group. Rejoining after leaving reactivates the old row.
-- Already being a member is a no-op that does not use up the invite.
-- ---------------------------------------------------------------------------

create or replace function public.redeem_invite(code text)
returns table (status text, group_id uuid)
language plpgsql volatile security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  found record;
begin
  if uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  select * into found from public.lookup_invite(code, true);
  if found.status <> 'ok' then
    return query select found.status, null::uuid;
    return;
  end if;

  if public.is_member(found.group_id) then
    return query select 'ok'::text, found.group_id;
    return;
  end if;

  insert into public.memberships as m (group_id, user_id, role)
  values (found.group_id, uid, 'member')
  on conflict on constraint memberships_pkey
    do update set left_at = null, role = 'member', joined_at = now();

  update public.invites set uses = uses + 1 where id = found.invite_id;

  return query select 'ok'::text, found.group_id;
end;
$$;
revoke all on function public.redeem_invite(text) from public, anon;
grant execute on function public.redeem_invite(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Owners must not be able to rewrite an invite's hash or counters through the API.
-- Through the table they may only revoke (revoked_at).
-- ---------------------------------------------------------------------------

revoke insert, update on public.invites from authenticated, anon;
grant update (revoked_at) on public.invites to authenticated;
