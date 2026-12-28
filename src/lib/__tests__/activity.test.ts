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
const base = { plans: [], expenses: [], settlements: [], comments: [], posts: [], photos: [], me: 'me', nameOf: (id: string) => id.toUpperCase(), now, limit: 4 };

describe('recentActivity', () => {
  it('mixes plans, expenses and payments, newest first', () => {
    const items = recentActivity({
      ...base, plans: [plan('p', 'dev', 3)], expenses: [expense('e', 'asha', 1)],
      settlements: [payment('s', 'dev', 'me', 2), payment('t', 'dev', 'asha', 4)],
    });
    expect(items.map((item) => item.text)).toEqual([
      'ASHA added Pizza · ₹1,240.50', 'DEV paid you ₹50', 'DEV suggested Dinner', 'DEV paid ASHA ₹50',
    ]);
    expect(items.map((item) => item.target)).toEqual([
      { kind: 'expense', id: 'e' }, null, { kind: 'plan', id: 'p' }, null,
    ]);
  });

  it('leaves out my own actions, undone payments and anything a week old', () => {
    expect(recentActivity({
      ...base, plans: [plan('p', 'me', 1), plan('q', 'dev', 7 * 24)], expenses: [expense('e', 'me', 1)],
      settlements: [payment('s', 'dev', 'me', 1, 'dev'), payment('t', 'me', 'dev', 1)],
    })).toEqual([]);
  });

  it('shows comments and where they are', () => {
    const comment = (id: string, author: string) => ({
      id, author, body: '8 instead?', createdAt: hoursAgo(1), target: { kind: 'plan' as const, id: 'p' }, about: 'Dinner',
    });
    expect(recentActivity({ ...base, comments: [comment('a', 'dev'), comment('b', 'me')] })).toMatchObject([
      { text: 'DEV on Dinner: 8 instead?', target: { kind: 'plan', id: 'p' } },
    ]);
  });

  it('shows posts with their space, cut short', () => {
    const post = (author: string) => ({ id: author, author, body: 'x'.repeat(100), createdAt: hoursAgo(1), spaceName: 'Trips', spaceEmoji: '🌴' });
    const items = recentActivity({ ...base, posts: [post('dev'), post('me')] });
    expect(items).toHaveLength(1);
    expect(items[0].text).toBe(`DEV in 🌴 Trips: ${'x'.repeat(80)}…`);
  });

  it('mentions photos, with the caption if there is one', () => {
    const photo = (id: string, caption: string | null) => ({ id, author: 'dev', caption, createdAt: hoursAgo(1) });
    const items = recentActivity({ ...base, photos: [photo('a', null), photo('b', 'Goa!')] });
    expect(items.map((item) => item.text)).toEqual(['DEV shared a photo', 'DEV shared a photo: Goa!']);
  });

  it('stops at the limit', () => {
    expect(recentActivity({ ...base, limit: 1, expenses: [expense('a', 'dev', 2), expense('b', 'dev', 1)] }).map((item) => item.key)).toEqual(['expense-b']);
  });
});
