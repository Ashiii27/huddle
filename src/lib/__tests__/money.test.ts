import { describe, expect, it } from '@jest/globals';

import { buildUpiLink, isUpiId, parseRupees, simplifyDebts, splitEqually } from '../money';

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

  it('suggests the same payments whatever order the balances arrive in', () => {
    const balances = [
      { userId: 'a', netPaise: 500 },
      { userId: 'b', netPaise: 500 },
      { userId: 'c', netPaise: -500 },
      { userId: 'd', netPaise: -500 },
    ];
    expect(simplifyDebts([...balances].reverse())).toEqual(simplifyDebts(balances));
  });

  it('refuses balances that do not sum to zero', () => {
    expect(() => simplifyDebts([{ userId: 'a', netPaise: 1 }])).toThrow();
  });
});

describe('buildUpiLink', () => {
  it('builds a UPI deep link in rupees', () => {
    const link = buildUpiLink({ vpa: 'asha@okhdfc', name: 'Asha & Co', amountPaise: 124050, note: 'Bar tab' });
    expect(link).toBe('upi://pay?pa=asha@okhdfc&pn=Asha%20%26%20Co&am=1240.50&cu=INR&tn=Bar%20tab');
  });

  it('rejects an invalid UPI id', () => {
    expect(() => buildUpiLink({ vpa: 'not a vpa', name: 'x', amountPaise: 100 })).toThrow();
  });
});

describe('isUpiId', () => {
  it.each(['asha@okhdfc', '9876543210@ybl', 'a.b-c_d@paytm'])('accepts %s', (id) => {
    expect(isUpiId(id)).toBe(true);
  });

  it.each(['', 'asha', '@okhdfc', 'asha@', 'asha @okhdfc', 'asha@okhdfc&am=1'])('rejects "%s"', (id) => {
    expect(isUpiId(id)).toBe(false);
  });
});
