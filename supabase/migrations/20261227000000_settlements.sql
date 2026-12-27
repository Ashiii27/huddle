-- Huddle: settling up. See docs/adr/0005-settlements.md.
--
-- A settlement records that one member paid another. It is a second ledger next to expenses:
-- group_balances sums both. Clients can only read it; writes go through create_settlement and
-- undo_settlement. Undoing keeps the record, like deleting an expense does.

create table public.settlements (
  id            uuid primary key default gen_random_uuid(),
  group_id      uuid not null references public.groups (id) on delete cascade,
  paid_by       uuid not null references auth.users (id),
  paid_to       uuid not null references auth.users (id),
  amount_paise  bigint not null check (amount_paise > 0),
  method        text not null check (method in ('upi', 'cash')),
  created_by    uuid not null references auth.users (id),
  created_at    timestamptz not null default now(),
  deleted_at    timestamptz,
  deleted_by    uuid references auth.users (id),
  check (paid_by <> paid_to)
);
create index settlements_group_time_idx on public.settlements (group_id, created_at desc);

alter table public.settlements enable row level security;
create policy settlements_select on public.settlements for select to authenticated
  using (public.is_member(group_id));

revoke all on public.settlements from anon, authenticated;
grant select on public.settlements to authenticated;

-- ---------------------------------------------------------------------------
-- group_balances now counts settlements: paying raises your balance, being paid lowers it.
-- ---------------------------------------------------------------------------

create or replace view public.group_balances with (security_invoker = true) as
select
  m.group_id,
  m.user_id,
  (coalesce(paid.total, 0) - coalesce(owed.total, 0)
    + coalesce(sent.total, 0) - coalesce(received.total, 0))::bigint as net_paise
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
) owed on owed.group_id = m.group_id and owed.user_id = m.user_id
left join (
  select t.group_id, t.paid_by as user_id, sum(t.amount_paise) as total
  from public.settlements t where t.deleted_at is null
  group by t.group_id, t.paid_by
) sent on sent.group_id = m.group_id and sent.user_id = m.user_id
left join (
  select t.group_id, t.paid_to as user_id, sum(t.amount_paise) as total
  from public.settlements t where t.deleted_at is null
  group by t.group_id, t.paid_to
) received on received.group_id = m.group_id and received.user_id = m.user_id;

-- ---------------------------------------------------------------------------
-- create_settlement: either side of the payment may record it. The amount can't be more than
-- the payer owes or the receiver is owed, so tapping twice can't record a debt twice.
-- ---------------------------------------------------------------------------

create or replace function public.create_settlement(gid uuid, payer uuid, payee uuid, total_paise bigint, how text)
returns uuid
language plpgsql volatile security definer set search_path = ''
as $$
declare
  new_id uuid;
  payer_net bigint;
  payee_net bigint;
begin
  if auth.uid() is null or not public.is_member(gid) then
    raise exception 'you are not a member of this group' using errcode = '42501';
  end if;
  if payer is null or payee is null or auth.uid() not in (payer, payee) then
    raise exception 'only the two people in a payment can record it' using errcode = '42501';
  end if;

  -- One settlement at a time per group, so the balances below include any that just finished.
  perform 1 from public.groups g where g.id = gid for no key update;

  select b.net_paise into payer_net from public.group_balances b where b.group_id = gid and b.user_id = payer;
  select b.net_paise into payee_net from public.group_balances b where b.group_id = gid and b.user_id = payee;
  if total_paise > coalesce(-payer_net, 0) or total_paise > coalesce(payee_net, 0) then
    raise exception 'the balances have changed, check what is still owed' using errcode = '22023';
  end if;

  insert into public.settlements (group_id, paid_by, paid_to, amount_paise, method, created_by)
  values (gid, payer, payee, total_paise, how, auth.uid())
  returning id into new_id;
  return new_id;
end;
$$;
revoke all on function public.create_settlement(uuid, uuid, uuid, bigint, text) from public, anon;
grant execute on function public.create_settlement(uuid, uuid, uuid, bigint, text) to authenticated;

-- ---------------------------------------------------------------------------
-- undo_settlement: either side of the payment. Undoing twice is a no-op.
-- ---------------------------------------------------------------------------

create or replace function public.undo_settlement(sid uuid)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  target public.settlements;
begin
  select * into target from public.settlements s where s.id = sid for update;

  -- Same answer for "doesn't exist" and "not your group", so ids can't be probed.
  if target.id is null or not public.is_member(target.group_id) then
    raise exception 'payment not found' using errcode = 'P0002';
  end if;
  if auth.uid() not in (target.paid_by, target.paid_to) then
    raise exception 'only the two people in a payment can undo it' using errcode = '42501';
  end if;

  update public.settlements set deleted_at = now(), deleted_by = auth.uid()
  where id = sid and deleted_at is null;
end;
$$;
revoke all on function public.undo_settlement(uuid) from public, anon;
grant execute on function public.undo_settlement(uuid) to authenticated;
