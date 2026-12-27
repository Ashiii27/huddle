import { useGroupData } from '@/hooks/use-group-data';
import { loadGroupMoney } from '@/lib/expenses';

/** The group's balances, recent expenses and payments. */
export function useMoney(groupId: string | undefined) {
  const { data: money, error, reload } = useGroupData(groupId, loadGroupMoney);
  return { money, error, reload };
}
