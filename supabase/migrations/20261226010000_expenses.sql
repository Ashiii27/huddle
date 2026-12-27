-- Huddle: shared expenses. See docs/adr/0004-expense-ledger.md.
--
-- * Amounts are integer paise. An expense's shares always add up to its amount.
-- * Clients can only read these tables. Every write goes through create_expense or
--   delete_expense, so an expense and its shares are saved together or not at all.
-- * Deleting hides an expense (deleted_at) and keeps the record.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.expenses (
  id            uuid primary key default gen_random_uuid(),
  group_id      uuid not null references public.groups (id) on delete cascade,
  description   text not null check (char_length(description) between 1 and 100),
  -- The cap (1 crore rupees) catches typos and keeps every sum far inside bigint.
  amount_paise  bigint not null check (amount_paise between 1 and 1000000000),
  paid_by       uuid not null references auth.users (id),
  created_by    uuid not null references auth.users (id),
  created_at    timestamptz not null default now(),
  deleted_at    timestamptz,
  deleted_by    uuid references auth.users (id),
  unique (id, group_id)
);
create index expenses_group_time_idx on public.expenses (group_id, created_at desc) where deleted_at is null;

create table public.expense_shares (
  expense_id   uuid not null,
  group_id     uuid not null,
  user_id      uuid not null references auth.users (id),
  share_paise  bigint not null check (share_paise > 0),
  primary key (expense_id, user_id),
  -- group_id is repeated here for RLS; this keeps it equal to the expense's group.
  foreign key (expense_id, group_id) references public.expenses (id, group_id) on delete cascade
);
create index expense_shares_group_idx on public.expense_shares (group_id);

-- ---------------------------------------------------------------------------
-- Row Level Security: members read, nobody writes through the table API
-- ---------------------------------------------------------------------------

alter table public.expenses       enable row level security;
alter table public.expense_shares enable row level security;

create policy expenses_select on public.expenses for select to authenticated
  using (public.is_member(group_id));
create policy expense_shares_select on public.expense_shares for select to authenticated
  using (public.is_member(group_id));

revoke all on public.expenses, public.expense_shares from anon, authenticated;
grant select on public.expenses, public.expense_shares to authenticated;

-- ---------------------------------------------------------------------------
-- create_expense: shares is a JSON array of {"user_id": uuid, "share_paise": integer}
-- ---------------------------------------------------------------------------

create or replace function public.create_expense(gid uuid, what text, total_paise bigint, payer uuid, shares jsonb)
returns uuid
language plpgsql volatile security definer set search_path = ''
as $$
declare
  new_id uuid;
  share_total numeric;
begin
  if auth.uid() is null or not public.is_member(gid) then
    raise exception 'you are not a member of this group' using errcode = '42501';
  end if;
  if shares is null or jsonb_typeof(shares) <> 'array' or jsonb_array_length(shares) = 0 then
    raise exception 'at least one person must share the expense' using errcode = '22023';
  end if;

  select sum(s.share_paise) into share_total
  from jsonb_to_recordset(shares) as s(user_id uuid, share_paise bigint);
  if share_total is distinct from total_paise then
    raise exception 'shares must add up to the total' using errcode = '22023';
  end if;

  -- Lock the memberships so nobody can leave between this check and the insert.
  perform 1 from public.memberships m
  where m.group_id = gid
    and (m.user_id = payer
      or m.user_id in (select s.user_id from jsonb_to_recordset(shares) as s(user_id uuid)))
  order by m.user_id
  for share;

  if exists (
    select 1
    from (select payer as user_id
          union
          select s.user_id from jsonb_to_recordset(shares) as s(user_id uuid)) people
    where not exists (
      select 1 from public.memberships m
      where m.group_id = gid and m.user_id = people.user_id and m.left_at is null)
  ) then
    raise exception 'everyone on an expense must be a current member' using errcode = '22023';
  end if;

  insert into public.expenses (group_id, description, amount_paise, paid_by, created_by)
  values (gid, btrim(what), total_paise, payer, auth.uid())
  returning id into new_id;

  insert into public.expense_shares (expense_id, group_id, user_id, share_paise)
  select new_id, gid, s.user_id, s.share_paise
  from jsonb_to_recordset(shares) as s(user_id uuid, share_paise bigint);

  return new_id;
end;
$$;
revoke all on function public.create_expense(uuid, text, bigint, uuid, jsonb) from public, anon;
grant execute on function public.create_expense(uuid, text, bigint, uuid, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- delete_expense: the person who added it, or the group owner. Deleting twice is a no-op.
-- ---------------------------------------------------------------------------

create or replace function public.delete_expense(eid uuid)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  target public.expenses;
begin
  select * into target from public.expenses e where e.id = eid for update;

  -- Same answer for "doesn't exist" and "not your group", so ids can't be probed.
  if target.id is null or not public.is_member(target.group_id) then
    raise exception 'expense not found' using errcode = 'P0002';
  end if;
  if target.created_by <> auth.uid() and not public.is_owner(target.group_id) then
    raise exception 'only the person who added an expense or the group owner can delete it' using errcode = '42501';
  end if;

  update public.expenses set deleted_at = now(), deleted_by = auth.uid()
  where id = eid and deleted_at is null;
end;
$$;
revoke all on function public.delete_expense(uuid) from public, anon;
grant execute on function public.delete_expense(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- group_balances: one row per person who is or was in the group.
-- Positive net_paise means they are owed money; negative means they owe.
-- security_invoker makes the view obey the caller's RLS. Without it, it would run as its
-- owner and show every group's balances to everyone.
-- ---------------------------------------------------------------------------

create view public.group_balances with (security_invoker = true) as
select
  m.group_id,
  m.user_id,
  (coalesce(paid.total, 0) - coalesce(owed.total, 0))::bigint as net_paise
from public.memberships m
left join (
  select e.group_id, e.paid_by as user_id, sum(e.amount_paise) as total
  from public.expenses e where e.deleted_at is null
  group by e.group_id, e.paid_by
) paid on paid.group_id = m.group_id and paid.user_id = m.user_id
left join (
  select s.group_id, s.user_id, sum(s.share_paise) as total
  from public.expense_shares s
  join public.expenses e on e.id = s.expense_id and e.deleted_at is null
  group by s.group_id, s.user_id
) owed on owed.group_id = m.group_id and owed.user_id = m.user_id;

revoke all on public.group_balances from anon, authenticated;
grant select on public.group_balances to authenticated;
