import { splitEqually, type Balance } from '@/lib/money';
import { loadSettlements, type Settlement } from '@/lib/settlements';
import { supabase } from '@/lib/supabase';

export type Share = { userId: string; sharePaise: number };
export type Expense = {
  id: string;
  description: string;
  amountPaise: number;
  paidBy: string;
  createdBy: string;
  createdAt: string;
  shares: Share[];
};
/** Everyone who is or was in the group, so old expenses still show a name. */
export type Person = { userId: string; name: string; upiId: string | null; active: boolean };
export type GroupMoney = { people: Person[]; balances: Balance[]; expenses: Expense[]; settlements: Settlement[] };

/** How many recent expenses the Money tab lists. Balances always cover all of them. */
export const RECENT_EXPENSES = 50;

export async function loadPeople(groupId: string): Promise<Person[]> {
  const { data: rows, error } = await supabase
    .from('memberships')
    .select('user_id, left_at')
    .eq('group_id', groupId)
    .order('joined_at');
  if (error) throw error;

  const ids = rows.map((row) => row.user_id as string);
  const { data: profiles, error: profilesError } = await supabase.from('profiles').select('id, name, upi_id').in('id', ids);
  if (profilesError) throw profilesError;

  const byId = new Map(profiles.map((profile) => [profile.id as string, profile]));
  return rows.map((row) => ({
    userId: row.user_id,
    name: byId.get(row.user_id)?.name ?? 'New member',
    upiId: byId.get(row.user_id)?.upi_id ?? null,
    active: row.left_at === null,
  }));
}

const EXPENSE_COLUMNS =
  'id, description, amount_paise, paid_by, created_by, created_at, expense_shares (user_id, share_paise)';

type ExpenseRow = {
  id: string;
  description: string;
  amount_paise: number;
  paid_by: string;
  created_by: string;
  created_at: string;
  expense_shares: { user_id: string; share_paise: number }[];
};

function toExpense(row: ExpenseRow): Expense {
  return {
    id: row.id,
    description: row.description,
    amountPaise: row.amount_paise,
    paidBy: row.paid_by,
    createdBy: row.created_by,
    createdAt: row.created_at,
    shares: row.expense_shares.map((share) => ({ userId: share.user_id, sharePaise: share.share_paise })),
  };
}

/** One expense however old it is, or null if it was deleted. */
export async function loadExpense(groupId: string, id: string): Promise<{ people: Person[]; expense: Expense | null }> {
  const [people, { data, error }] = await Promise.all([
    loadPeople(groupId),
    supabase.from('expenses').select(EXPENSE_COLUMNS).eq('group_id', groupId).eq('id', id).is('deleted_at', null).maybeSingle(),
  ]);
  if (error) throw error;
  return { people, expense: data ? toExpense(data) : null };
}

export async function loadGroupMoney(groupId: string): Promise<GroupMoney> {
  const [people, balances, expenses, settlements] = await Promise.all([
    loadPeople(groupId),
    supabase.from('group_balances').select('user_id, net_paise').eq('group_id', groupId),
    supabase
      .from('expenses')
      .select(EXPENSE_COLUMNS)
      .eq('group_id', groupId)
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .limit(RECENT_EXPENSES),
    loadSettlements(groupId),
  ]);
  if (balances.error) throw balances.error;
  if (expenses.error) throw expenses.error;

  return {
    people,
    settlements,
    balances: balances.data.map((row) => ({ userId: row.user_id, netPaise: row.net_paise })),
    expenses: expenses.data.map(toExpense),
  };
}

export async function createExpense(input: {
  groupId: string;
  description: string;
  amountPaise: number;
  paidBy: string;
  shares: Share[];
}): Promise<void> {
  const { error } = await supabase.rpc('create_expense', {
    gid: input.groupId,
    what: input.description,
    total_paise: input.amountPaise,
    payer: input.paidBy,
    shares: input.shares.map((share) => ({ user_id: share.userId, share_paise: share.sharePaise })),
  });
  if (error) throw error;
}

export async function deleteExpense(id: string): Promise<void> {
  const { error } = await supabase.rpc('delete_expense', { eid: id });
  if (error) throw error;
}

/** Equal shares. Splitting a few paise between more people leaves some with nothing; skip them. */
export function equalShares(amountPaise: number, userIds: string[]): Share[] {
  if (userIds.length === 0) return [];
  return [...splitEqually(amountPaise, userIds)]
    .map(([userId, sharePaise]) => ({ userId, sharePaise }))
    .filter((share) => share.sharePaise > 0);
}
