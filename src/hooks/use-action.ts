import { useState } from 'react';

import { successHaptic } from '@/lib/haptics';

/**
 * Runs one change at a time and keeps its error. `after` runs either way, because a refusal
 * usually means what's on screen is out of date.
 */
export function useAction(after: () => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await action();
      successHaptic();
    } catch (actionError) {
      setError((actionError as { message?: string }).message ?? 'Something went wrong. Try again.');
    }
    after();
    setBusy(false);
  }

  return { run, busy, error };
}
