import type { Settlement } from '@/lib/settlements';
import { supabase } from '@/lib/supabase';

export type Nudge = {
  id: string;
  /** Null for a nudge to pay `from` back. */
  planId: string | null;
  from: string;
  to: string;
  createdAt: Date;
};

const DAY_MS = 24 * 60 * 60 * 1000;
const DAYS_SHOWN = 7;

/** The last week's nudges, newest first. Only the two people involved see one about money. */
export async function loadNudges(groupId: string): Promise<Nudge[]> {
  const { data, error } = await supabase
    .from('nudges')
    .select('id, plan_id, from_user, to_user, created_at')
    .eq('group_id', groupId)
    .gt('created_at', new Date(Date.now() - DAYS_SHOWN * DAY_MS).toISOString())
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data.map((row) => ({
    id: row.id,
    planId: row.plan_id,
    from: row.from_user,
    to: row.to_user,
    createdAt: new Date(row.created_at),
  }));
}

const isToday = (nudge: Nudge, now: Date) => now.getTime() - nudge.createdAt.getTime() < DAY_MS;

/** A person gets one nudge a day for each plan, whoever sends it. */
export function nudgedAboutPlan(nudges: Nudge[], planId: string, to: string, now: Date): boolean {
  return nudges.some((nudge) => nudge.planId === planId && nudge.to === to && isToday(nudge, now));
}

export function nudgedToPay(nudges: Nudge[], from: string, to: string, now: Date): boolean {
  return nudges.some((nudge) => !nudge.planId && nudge.from === from && nudge.to === to && isToday(nudge, now));
}

/** People waiting for me to pay them back, leaving out anyone I've paid since they asked. */
export function askingMeToPay(nudges: Nudge[], settlements: Settlement[], me: string): string[] {
  const waiting = nudges.filter(
    (nudge) =>
      !nudge.planId &&
      nudge.to === me &&
      !settlements.some(
        (payment) =>
          payment.paidBy === me && payment.paidTo === nudge.from && !payment.undoneBy && new Date(payment.createdAt) > nudge.createdAt,
      ),
  );
  return [...new Set(waiting.map((nudge) => nudge.from))];
}

export async function nudgeAboutPlan(planId: string, who: string): Promise<void> {
  const { error } = await supabase.rpc('nudge_about_plan', { pid: planId, who });
  if (error) throw error;
}

export async function nudgeToPay(groupId: string, who: string): Promise<void> {
  const { error } = await supabase.rpc('nudge_to_pay', { gid: groupId, who });
  if (error) throw error;
}
