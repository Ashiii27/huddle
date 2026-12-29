import { useState } from 'react';

import { successHaptic } from '@/lib/haptics';
import { latestOnly } from '@/lib/latest-only';

/**
 * Something you pick with a tap, such as a vote. It shows at once and saves behind that, and if you change your mind
 * while it's saving, your last tap wins. `after` re-reads it, whether or not the save worked.
 */
export function useChoice<T>(saved: T, after: () => void) {
  const [run] = useState(latestOnly);
  const [tapped, setTapped] = useState<{ value: T } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // The server has caught up, so what it says counts again.
  if (tapped && tapped.value === saved) setTapped(null);

  async function choose(value: T, save: () => Promise<void>) {
    setTapped({ value });
    setError(null);
    try {
      if (!(await run(save))) return;
      successHaptic();
    } catch (saveError) {
      setTapped(null);
      setError((saveError as { message?: string }).message ?? 'Something went wrong. Try again.');
    }
    after();
  }

  return { value: tapped ? tapped.value : saved, choose, error };
}
