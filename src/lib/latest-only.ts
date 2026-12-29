/**
 * Runs one action at a time. Of the ones that arrive meanwhile, only the newest runs next, because it's the last
 * thing you asked for. Resolves to false if a run already going will take care of it.
 */
export function latestOnly(): (action: () => Promise<void>) => Promise<boolean> {
  let running = false;
  let next: (() => Promise<void>) | null = null;

  return async function run(action) {
    next = action;
    if (running) return false;
    running = true;
    let failure: { error: unknown } | null = null;
    while (next) {
      const now: () => Promise<void> = next;
      next = null;
      try {
        await now();
        failure = null;
      } catch (error) {
        failure = { error };
      }
    }
    running = false;
    if (failure) throw failure.error;
    return true;
  };
}
