import { describe, expect, it } from '@jest/globals';

import { buildUpiLink, parseRupees, simplifyDebts, splitEqually } from '../money';

describe('parseRupees', () => {
  it.each([
    ['1240', 124000],
    ['1,240.5', 124050],
    ['₹ 99.99', 9999],
    ['.5', 50],
    ['12.', 1200],
    ['0', 0],
    // 1.15 * 100 is 114.99999999999999 in floats.
    ['1.15', 115],
  ])('reads %s', (input, paise) => {
    expect(parseRupees(input)).toBe(paise);
  });

  it.each(['', '.', 'abc', '-5', '1.234', '1.2.3', '1e5'])('rejects "%s"', (input) => {
    expect(parseRupees(input)).toBeNull();
  });
});

describe('splitEqually', () => {
  it('splits so shares sum exactly to the total', () => {
    const shares = splitEqually(1000, ['a', 'b', 'c']);
    expect([...shares.values()]).toEqual([334, 333, 333]);
    expect([...shares.values()].reduce((s, v) => s + v, 0)).toBe(1000);
  });

  it('rejects fractional paise', () => {
    expect(() => splitEqually(10.5, ['a'])).toThrow();
  });
});

describe('simplifyDebts', () => {
  it('clears everyone with at most n-1 payments', () => {
    const payments = simplifyDebts([
      { userId: 'asha', netPaise: 60000 },
      { userId: 'rahul', netPaise: -20000 },
      { userId: 'meera', netPaise: -30000 },
      { userId: 'dev', netPaise: -10000 },
    ]);
    expect(payments.length).toBeLessThanOrEqual(3);
    const net = new Map<string, number>();
    for (const p of payments) {
      net.set(p.from, (net.get(p.from) ?? 0) + p.amountPaise);
      net.set(p.to, (net.get(p.to) ?? 0) - p.amountPaise);
    }
    expect(net.get('asha')).toBe(-60000);
    expect(net.get('meera')).toBe(30000);
  });

  it('refuses balances that do not sum to zero', () => {
    expect(() => simplifyDebts([{ userId: 'a', netPaise: 1 }])).toThrow();
  });
});

describe('buildUpiLink', () => {
  it('builds a UPI deep link in rupees', () => {
    const link = buildUpiLink({ vpa: 'asha@okhdfc', name: 'Asha', amountPaise: 124050, note: 'Bar tab' });
    expect(link).toBe('upi://pay?pa=asha%40okhdfc&pn=Asha&am=1240.50&cu=INR&tn=Bar+tab');
  });

  it('rejects an invalid UPI id', () => {
    expect(() => buildUpiLink({ vpa: 'not a vpa', name: 'x', amountPaise: 100 })).toThrow();
  });
});
