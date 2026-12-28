import { describe, expect, it, jest } from '@jest/globals';

import { recentActivity } from '../activity';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

const now = new Date('2026-12-28T12:00:00Z');
const hoursAgo = (hours: number) => new Date(now.getTime() - hours * 3_600_000);
const plan = (id: string, createdBy: string, hours: number) => ({
  id, title: 'Dinner', createdBy, createdAt: hoursAgo(hours), votesCloseAt: null,
  times: [], places: [], answered: [], confirmedTime: null, confirmedPlace: null,
});
const expense = (id: string, createdBy: string, hours: number) => ({
  id, description: 'Pizza', amountPaise: 124050, paidBy: createdBy, createdBy, createdAt: hoursAgo(hours).toISOString(), shares: [],
});
const payment = (id: string, paidBy: string, paidTo: string, hours: number, undoneBy: string | null = null) => ({
  id, paidBy, paidTo, amountPaise: 5000, method: 'upi' as const, createdAt: hoursAgo(hours).toISOString(), undoneBy,
});
const base = { plans: [], expenses: [], settlements: [], me: 'me', nameOf: (id: string) => id.toUpperCase(), now, limit: 4 };

describe('recentActivity', () => {
  it('mixes plans, expenses and payments, newest first', () => {
    const items = recentActivity({
      ...base, plans: [plan('p', 'dev', 3)], expenses: [expense('e', 'asha', 1)],
      settlements: [payment('s', 'dev', 'me', 2), payment('t', 'dev', 'asha', 4)],
    });
    expect(items.map((item) => item.text)).toEqual([
      'ASHA added Pizza · ₹1,240.50', 'DEV paid you ₹50', 'DEV suggested Dinner', 'DEV paid ASHA ₹50',
    ]);
    expect(items.map((item) => item.planId)).toEqual([null, null, 'p', null]);
  });

  it('leaves out my own actions, undone payments and anything a week old', () => {
    expect(recentActivity({
      ...base, plans: [plan('p', 'me', 1), plan('q', 'dev', 7 * 24)], expenses: [expense('e', 'me', 1)],
      settlements: [payment('s', 'dev', 'me', 1, 'dev'), payment('t', 'me', 'dev', 1)],
    })).toEqual([]);
  });

  it('stops at the limit', () => {
    expect(recentActivity({ ...base, limit: 1, expenses: [expense('a', 'dev', 2), expense('b', 'dev', 1)] }).map((item) => item.key)).toEqual(['expense-b']);
  });
});
