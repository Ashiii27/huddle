import { useGroupData } from '@/hooks/use-group-data';
import { loadNudges } from '@/lib/nudges';

/** The group's nudges from the last week. */
export function useNudges(groupId: string | undefined) {
  const { data: nudges, error, reload } = useGroupData(groupId, loadNudges);
  return { nudges, error, reload };
}
