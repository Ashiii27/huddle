import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { createDemoClient } from '../demo';
import { DEMO_USER } from '../demo-data';
import { deleteExpense } from '../expenses';
import { changeText, loadMoneyHistory, type MoneyChange } from '../money-history';
import { undoSettlement } from '../settlements';

let mockClient: ReturnType<typeof createDemoClient>;
jest.mock('@/lib/supabase', () => ({
  supabase: { from: (table: string) => mockClient.from(table), rpc: (name: string, args: object) => mockClient.rpc(name, args), get storage() { return mockClient.storage; } },
}));

const nameOf = (id: string) => (id === 'me' ? 'You' : id);
const base = { key: 'x', at: new Date(), amountPaise: 100 };

describe('changeText', () => {
  it('says who did what', () => {
    const text = (change: Partial<MoneyChange>) => changeText({ ...base, ...change } as MoneyChange, 'me', nameOf);
    expect(text({ kind: 'added', who: 'Dev', description: 'Pizza', paidBy: 'Dev' })).toBe('Dev added Pizza');
    expect(text({ kind: 'added', who: 'Dev', description: 'Pizza', paidBy: 'me' })).toBe('Dev added Pizza, paid by you');
    expect(text({ kind: 'deleted', who: 'me', description: 'Pizza', paidBy: 'Dev' })).toBe('You deleted Pizza');
    expect(text({ kind: 'recorded', who: 'me', paidBy: 'me', paidTo: 'Dev', method: 'upi' })).toBe('You recorded a UPI payment from you to Dev');
    expect(text({ kind: 'undid', who: 'Dev', paidBy: 'Asha', paidTo: 'Dev', method: 'cash' })).toBe('Dev undid a cash payment from Asha to Dev');
  });
});

describe('loadMoneyHistory', () => {
  beforeEach(() => {
    mockClient = createDemoClient();
  });

  it('puts an old expense deleted just now at the top, and keeps when it was added', async () => {
    await deleteExpense('demo-exp-hotel');
    const { changes } = await loadMoneyHistory('demo-group', 40);
    expect(changes[0]).toMatchObject({ kind: 'deleted', description: 'Goa hotel', who: DEMO_USER });
    expect(changes[changes.length - 1]).toMatchObject({ kind: 'added', description: 'Goa hotel' });
  });

  it('shows an undone payment twice: recorded, then undone', async () => {
    await undoSettlement('demo-pay-1');
    const { changes } = await loadMoneyHistory('demo-group', 40);
    expect(changes.filter((change) => change.key.endsWith('demo-pay-1')).map((change) => change.kind)).toEqual(['undid', 'recorded']);
  });

  it('says when there is more, and never skips anything', async () => {
    const whole = await loadMoneyHistory('demo-group', 40);
    expect(whole.more).toBe(false);
    for (let limit = 1; limit < whole.changes.length; limit++) {
      const page = await loadMoneyHistory('demo-group', limit);
      expect(page.changes).toEqual(whole.changes.slice(0, limit));
      expect(page.more).toBe(true);
    }
  });
});
