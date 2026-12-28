import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';

/**
 * Something that belongs to the group, re-read every time the screen comes into view.
 * `load` must be a stable function, such as one defined at the top of a module.
 */
export function useGroupData<T>(groupId: string | undefined, load: (groupId: string) => Promise<T>) {
  // Not useFocusEffect: it waits for an event that has already passed when a guard swaps the
  // sign-in page for Home, which left new members looking at "Loading…".
  const inView = useIsFocused();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!groupId || !inView) return;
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
    // reloadKey is here so reload() runs this again.
  }, [groupId, inView, load, reloadKey]);

  return { data, error, reload: () => setReloadKey((key) => key + 1) };
}
