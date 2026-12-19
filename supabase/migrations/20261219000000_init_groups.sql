-- Huddle: core tenancy tables (profiles, groups, memberships, invites).
-- Every group-owned row is protected by RLS that checks membership through is_member().

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 60),
  avatar_url  text,
  upi_id      text check (upi_id is null or upi_id ~ '^[A-Za-z0-9._-]{2,256}@[A-Za-z][A-Za-z0-9.-]{1,64}$'),
  push_token  text,
  created_at  timestamptz not null default now()
);

create table public.groups (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 60),
  emoji       text not null default '🫂',
  color       text not null default '#208AEF' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  created_by  uuid not null references auth.users (id),
  created_at  timestamptz not null default now()
);

create type public.member_role as enum ('owner', 'member');

create table public.memberships (
  group_id   uuid not null references public.groups (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  role       public.member_role not null default 'member',
  joined_at  timestamptz not null default now(),
  left_at    timestamptz,               -- soft removal keeps history
  primary key (group_id, user_id)
);
create index memberships_user_idx on public.memberships (user_id) where left_at is null;

create table public.invites (
  id          uuid primary key default gen_random_uuid(),
  group_id    uuid not null references public.groups (id) on delete cascade,
  code_hash   text not null unique,     -- sha256 of the 128-bit code; the plain code is never stored
  expires_at  timestamptz not null default now() + interval '7 days',
  max_uses    int not null default 10 check (max_uses between 1 and 50),
  uses        int not null default 0,
  revoked_at  timestamptz,
  created_by  uuid not null references auth.users (id),
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Membership helpers (security definer so policies don't recurse into RLS)
-- ---------------------------------------------------------------------------

create or replace function public.is_member(gid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.memberships m
    where m.group_id = gid and m.user_id = auth.uid() and m.left_at is null
  );
$$;

create or replace function public.is_owner(gid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.memberships m
    where m.group_id = gid and m.user_id = auth.uid() and m.left_at is null and m.role = 'owner'
  );
$$;

revoke all on function public.is_member(uuid) from public;
revoke all on function public.is_owner(uuid) from public;
grant execute on function public.is_member(uuid) to authenticated;
grant execute on function public.is_owner(uuid) to authenticated;

-- Whoever creates a group becomes its owner.
create or replace function public.handle_new_group()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.memberships (group_id, user_id, role) values (new.id, new.created_by, 'owner');
  return new;
end;
$$;

create trigger on_group_created
  after insert on public.groups
  for each row execute function public.handle_new_group();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.profiles    enable row level security;
alter table public.groups      enable row level security;
alter table public.memberships enable row level security;
alter table public.invites     enable row level security;

-- profiles: you manage your own; you can see people you share an active group with.
create policy profiles_select on public.profiles for select to authenticated
  using (
    id = auth.uid()
    or exists (
      select 1 from public.memberships mine
      join public.memberships theirs on theirs.group_id = mine.group_id
      where mine.user_id = auth.uid() and mine.left_at is null
        and theirs.user_id = profiles.id
    )
  );
create policy profiles_insert on public.profiles for insert to authenticated with check (id = auth.uid());
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- groups: members read; anyone signed in may create (and becomes owner); owners edit.
-- created_by is also allowed so `insert ... returning` works: RETURNING is checked
-- before the after-insert trigger has added the owner's membership row.
create policy groups_select on public.groups for select to authenticated
  using (public.is_member(id) or created_by = auth.uid());
create policy groups_insert on public.groups for insert to authenticated with check (created_by = auth.uid());
create policy groups_update on public.groups for update to authenticated
  using (public.is_owner(id)) with check (public.is_owner(id));

-- memberships: members see the roster; owners remove people (soft, via left_at);
-- members may leave themselves. Joining happens only through the redeem-invite Edge Function.
create policy memberships_select on public.memberships for select to authenticated using (public.is_member(group_id));
create policy memberships_update on public.memberships for update to authenticated
  using (public.is_owner(group_id) or user_id = auth.uid())
  with check (public.is_owner(group_id) or user_id = auth.uid());
-- Column-level grant: through the API a membership can only be ended (left_at).
-- Without this, a member could update their own row to role = 'owner'.
revoke update on public.memberships from authenticated, anon;
grant update (left_at) on public.memberships to authenticated;

-- invites: owners create, list and revoke. Redemption is server-side only.
create policy invites_select on public.invites for select to authenticated using (public.is_owner(group_id));
create policy invites_insert on public.invites for insert to authenticated
  with check (public.is_owner(group_id) and created_by = auth.uid());
create policy invites_update on public.invites for update to authenticated
  using (public.is_owner(group_id)) with check (public.is_owner(group_id));
