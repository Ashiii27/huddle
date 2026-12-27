import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

/**
 * Something that belongs to the group, re-read every time the screen gains focus.
 * `load` must be a stable function, such as one defined at the top of a module.
 */
export function useGroupData<T>(groupId: string | undefined, load: (groupId: string) => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useFocusEffect(
    useCallback(() => {
      if (!groupId) return;
      let active = true;
      load(groupId)
        .then((loaded) => {
          if (!active) return;
          setData(loaded);
          setError(null);
        })
        .catch((loadError: { message?: string }) => {
          if (active) setError(loadError.message ?? 'Could not load this. Check your connection.');
        });
      return () => {
        active = false;
      };
      // reloadKey is here so reload() gives the effect a new identity and runs it again.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [groupId, load, reloadKey]),
  );

  return { data, error, reload: () => setReloadKey((key) => key + 1) };
}
