import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { loadGroupMoney, type GroupMoney } from '@/lib/expenses';

/** The group's balances and recent expenses, re-read every time the screen gains focus. */
export function useMoney(groupId: string | undefined) {
  const [money, setMoney] = useState<GroupMoney | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useFocusEffect(
    useCallback(() => {
      if (!groupId) return;
      let active = true;
      loadGroupMoney(groupId)
        .then((loaded) => {
          if (!active) return;
          setMoney(loaded);
          setError(null);
        })
        .catch((loadError: { message?: string }) => {
          if (active) setError(loadError.message ?? 'Could not load the money.');
        });
      return () => {
        active = false;
      };
      // reloadKey is here so reload() gives the effect a new identity and runs it again.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [groupId, reloadKey]),
  );

  return { money, error, reload: () => setReloadKey((key) => key + 1) };
}
