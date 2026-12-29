import { describe, expect, it } from '@jest/globals';

import { billsFor, type JustPaid } from '../bills';
import type { Payment } from '../money';
import type { Settlement } from '../settlements';

const toCaptain: Payment = { from: 'me', to: 'captain', amountPaise: 113_000 };
const toAsha: Payment = { from: 'me', to: 'asha', amountPaise: 5_000 };
const between: Payment = { from: 'dev', to: 'captain', amountPaise: 335_000 };

const paid = (id: string, payment: Payment, undoneBy: string | null = null): Settlement => ({
  id,
  paidBy: payment.from,
  paidTo: payment.to,
  amountPaise: payment.amountPaise,
  method: 'upi',
  createdAt: '2026-12-29T10:00:00Z',
  undoneBy,
});
const justPaid = (known: string[] = []): JustPaid => ({ payment: toCaptain, method: 'upi', known });

describe('billsFor', () => {
  it('keeps your bills apart from everyone else’s', () => {
    expect(billsFor([between, toCaptain], [], 'me', null)).toEqual({ mine: [toCaptain], others: [between], settled: null });
    expect(billsFor([between], [], 'captain', null).mine).toEqual([between]);
  });

  it('stamps a bill straight away, and never asks for it again while the new balances load', () => {
    const bills = billsFor([toCaptain, toAsha], [], 'me', justPaid());
    expect(bills.mine).toEqual([toAsha]);
    expect(bills.settled).toEqual({ payment: toCaptain, method: 'upi', id: null });
  });

  it('finds the payment to undo once it has loaded', () => {
    expect(billsFor([toAsha], [paid('new', toCaptain)], 'me', justPaid()).settled?.id).toBe('new');
  });

  it('never offers to undo an older payment that looks the same', () => {
    const old = paid('last-week', toCaptain);
    expect(billsFor([toCaptain], [old], 'me', justPaid(['last-week'])).settled?.id).toBeNull();
    expect(billsFor([], [paid('new', toCaptain), old], 'me', justPaid(['last-week'])).settled?.id).toBe('new');
  });

  it('asks again once it has been undone', () => {
    const bills = billsFor([toCaptain], [paid('new', toCaptain, 'captain')], 'me', justPaid());
    expect(bills).toEqual({ mine: [toCaptain], others: [], settled: null });
  });

  it('shows a new debt to the same friend instead of the old stamp', () => {
    const more = { ...toCaptain, amountPaise: 20_000 };
    expect(billsFor([more], [paid('new', toCaptain)], 'me', justPaid())).toEqual({ mine: [more], others: [], settled: null });
  });
});
