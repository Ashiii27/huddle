import { loadPeople, type Person } from '@/lib/people';
import type { PaymentMethod } from '@/lib/settlements';
import { supabase } from '@/lib/supabase';

/** One thing somebody did to the group's money. */
export type MoneyChange = {
  key: string;
  who: string;
  at: Date;
  amountPaise: number;
} & (
  | { kind: 'added' | 'deleted'; description: string; paidBy: string }
  | { kind: 'recorded' | 'undid'; paidBy: string; paidTo: string; method: PaymentMethod }
);

/** How many changes the history loads at a time. */
export const HISTORY_PAGE = 40;

type ExpenseRow = {
  id: string;
  description: string;
  amount_paise: number;
  paid_by: string;
  created_by: string;
  created_at: string;
  deleted_by: string | null;
  deleted_at: string | null;
};
type PaymentRow = Omit<ExpenseRow, 'description'> & { paid_to: string; method: PaymentMethod };

const EXPENSE_COLUMNS = 'id, description, amount_paise, paid_by, created_by, created_at, deleted_by, deleted_at';
const PAYMENT_COLUMNS = 'id, paid_by, paid_to, amount_paise, method, created_by, created_at, deleted_by, deleted_at';

const expenseChange = (kind: 'added' | 'deleted', row: ExpenseRow): MoneyChange => ({
  key: `${kind}-${row.id}`,
  kind,
  who: (kind === 'added' ? row.created_by : row.deleted_by) ?? '',
  at: new Date((kind === 'added' ? row.created_at : row.deleted_at)!),
  amountPaise: row.amount_paise,
  description: row.description,
  paidBy: row.paid_by,
});

const paymentChange = (kind: 'recorded' | 'undid', row: PaymentRow): MoneyChange => ({
  key: `${kind}-${row.id}`,
  kind,
  who: (kind === 'recorded' ? row.created_by : row.deleted_by) ?? '',
  at: new Date((kind === 'recorded' ? row.created_at : row.deleted_at)!),
  amountPaise: row.amount_paise,
  paidBy: row.paid_by,
  paidTo: row.paid_to,
  method: row.method,
});

/**
 * The latest changes, newest first. Nothing extra is stored: each expense and payment already remembers
 * who added it, who took it back, and when. An old expense can be deleted today, so what was added and what
 * was taken back are asked for separately, each up to the limit. The newest of all of them must be among those.
 */
export async function loadMoneyHistory(
  groupId: string,
  limit: number,
): Promise<{ people: Person[]; changes: MoneyChange[]; more: boolean }> {
  const latest = (table: 'expenses' | 'settlements', columns: string, time: 'created_at' | 'deleted_at') =>
    supabase
      .from(table)
      .select(columns)
      .eq('group_id', groupId)
      .not(time, 'is', null)
      .order(time, { ascending: false })
      .limit(limit + 1);
  const [people, ...results] = await Promise.all([
    loadPeople(groupId),
    latest('expenses', EXPENSE_COLUMNS, 'created_at'),
    latest('expenses', EXPENSE_COLUMNS, 'deleted_at'),
    latest('settlements', PAYMENT_COLUMNS, 'created_at'),
    latest('settlements', PAYMENT_COLUMNS, 'deleted_at'),
  ]);
  const failed = results.find((result) => result.error);
  if (failed) throw failed.error;

  const [added, deleted, recorded, undone] = results.map((result) => (result.data ?? []) as unknown[]);
  const all = [
    ...(added as ExpenseRow[]).map((row) => expenseChange('added', row)),
    ...(deleted as ExpenseRow[]).map((row) => expenseChange('deleted', row)),
    ...(recorded as PaymentRow[]).map((row) => paymentChange('recorded', row)),
    ...(undone as PaymentRow[]).map((row) => paymentChange('undid', row)),
  ].sort((a, b) => b.at.getTime() - a.at.getTime());
  return { people, changes: all.slice(0, limit), more: all.length > limit };
}

/** "Dev added Pizza, paid by Asha", "You undid a payment from Meera to Ravi". */
export function changeText(change: MoneyChange, me: string, nameOf: (userId: string) => string): string {
  const who = nameOf(change.who);
  const inside = (userId: string) => (userId === me ? 'you' : nameOf(userId));
  if ('description' in change) {
    if (change.kind === 'deleted') return `${who} deleted ${change.description}`;
    const payer = change.paidBy === change.who ? '' : `, paid by ${inside(change.paidBy)}`;
    return `${who} added ${change.description}${payer}`;
  }
  const payment = `a ${change.method === 'upi' ? 'UPI' : 'cash'} payment from ${inside(change.paidBy)} to ${inside(change.paidTo)}`;
  return change.kind === 'recorded' ? `${who} recorded ${payment}` : `${who} undid ${payment}`;
}
