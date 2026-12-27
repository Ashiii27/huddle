import { useGroupData } from '@/hooks/use-group-data';
import { loadGroupPlans } from '@/lib/plans';

/** The group's plans and the people in it. */
export function usePlans(groupId: string | undefined) {
  const { data, error, reload } = useGroupData(groupId, loadGroupPlans);
  return { people: data?.people ?? null, plans: data?.plans ?? null, error, reload };
}
