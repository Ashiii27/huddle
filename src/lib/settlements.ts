import { supabase } from '@/lib/supabase';

export type PaymentMethod = 'upi' | 'cash';
export type Settlement = {
  id: string;
  paidBy: string;
  paidTo: string;
  amountPaise: number;
  method: PaymentMethod;
  createdAt: string;
  /** Who undid it, or null while it counts. */
  undoneBy: string | null;
};

/** How many recent payments the Money tab lists. Balances always cover all of them. */
const RECENT_SETTLEMENTS = 20;

/** Recent payments, including undone ones, so nobody's payment disappears without a trace. */
export async function loadSettlements(groupId: string): Promise<Settlement[]> {
  const { data, error } = await supabase
    .from('settlements')
    .select('id, paid_by, paid_to, amount_paise, method, created_at, deleted_by')
    .eq('group_id', groupId)
    .order('created_at', { ascending: false })
    .limit(RECENT_SETTLEMENTS);
  if (error) throw error;
  return data.map((row) => ({
    id: row.id,
    paidBy: row.paid_by,
    paidTo: row.paid_to,
    amountPaise: row.amount_paise,
    method: row.method,
    createdAt: row.created_at,
    undoneBy: row.deleted_by,
  }));
}

export async function createSettlement(input: {
  groupId: string;
  paidBy: string;
  paidTo: string;
  amountPaise: number;
  method: PaymentMethod;
}): Promise<void> {
  const { error } = await supabase.rpc('create_settlement', {
    gid: input.groupId,
    payer: input.paidBy,
    payee: input.paidTo,
    total_paise: input.amountPaise,
    how: input.method,
  });
  if (error) throw error;
}

export async function undoSettlement(id: string): Promise<void> {
  const { error } = await supabase.rpc('undo_settlement', { sid: id });
  if (error) throw error;
}
