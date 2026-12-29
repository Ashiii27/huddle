import { expect, test } from '@jest/globals';

import { latestOnly } from '../latest-only';

/** An action that waits until it's told to finish. */
function slow(log: string[], name: string) {
  let finish = () => {};
  const action = () =>
    new Promise<void>((resolve) => {
      log.push(name);
      finish = resolve;
    });
  return { action, finish: () => finish() };
}

test('while one runs, only the newest of the others runs next', async () => {
  const log: string[] = [];
  const run = latestOnly();
  const pizza = slow(log, 'pizza');
  const first = run(pizza.action);
  await expect(run(async () => void log.push('dosa'))).resolves.toBe(false);
  await expect(run(async () => void log.push('idli'))).resolves.toBe(false);
  pizza.finish();
  await expect(first).resolves.toBe(true);
  expect(log).toEqual(['pizza', 'idli']);
});

test('only the last one decides whether it worked', async () => {
  const run = latestOnly();
  const fails = async () => {
    throw new Error('offline');
  };
  await expect(run(fails)).rejects.toThrow('offline');
  const first = run(fails);
  run(async () => {});
  await expect(first).resolves.toBe(true);
});
