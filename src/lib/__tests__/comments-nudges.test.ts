import { describe, expect, it, jest } from '@jest/globals';

import { toThreads } from '../comments';
import { askingMeToPay, nudgedAboutPlan, nudgedToPay } from '../nudges';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

const now = new Date('2026-12-28T12:00:00Z');
const hoursAgo = (hours: number) => new Date(now.getTime() - hours * 3_600_000);

describe('toThreads', () => {
  const comment = (id: string, body: string | null, parentId: string | null = null) => ({ id, parentId, author: 'dev', body, createdAt: now, reactions: [] });
  const shape = (threads: ReturnType<typeof toThreads>) => threads.map((thread) => [thread.id, thread.replies.map((reply) => reply.id)]);

  it('puts replies under their comment', () => {
    expect(shape(toThreads([comment('a', 'x'), comment('b', 'y'), comment('a1', 'z', 'a')]))).toEqual([['a', ['a1']], ['b', []]]);
  });

  it('keeps a deleted comment only while it has replies', () => {
    expect(shape(toThreads([comment('a', null), comment('a1', 'z', 'a'), comment('b', null), comment('b1', null, 'b')]))).toEqual([['a', ['a1']]]);
  });
});

describe('nudges', () => {
  const nudge = (planId: string | null, from: string, to: string, hours: number) => ({ id: 'n', planId, from, to, createdAt: hoursAgo(hours) });
  const payment = (hours: number, undoneBy: string | null = null) => ({
    id: 's', paidBy: 'me', paidTo: 'dev', amountPaise: 1, method: 'cash' as const, createdAt: hoursAgo(hours).toISOString(), undoneBy,
  });

  it('blocks a second nudge about a plan for a day, whoever sent the first', () => {
    expect(nudgedAboutPlan([nudge('p', 'asha', 'dev', 23)], 'p', 'dev', now)).toBe(true);
    expect(nudgedAboutPlan([nudge('p', 'asha', 'dev', 24)], 'p', 'dev', now)).toBe(false);
    expect(nudgedAboutPlan([nudge('q', 'asha', 'dev', 1)], 'p', 'dev', now)).toBe(false);
  });

  it('counts payment nudges per pair, apart from plans', () => {
    expect(nudgedToPay([nudge(null, 'me', 'dev', 1)], 'me', 'dev', now)).toBe(true);
    expect(nudgedToPay([nudge(null, 'asha', 'dev', 1), nudge('p', 'me', 'dev', 1)], 'me', 'dev', now)).toBe(false);
  });

  it('stops showing someone I have paid since they asked', () => {
    const nudges = [nudge(null, 'dev', 'me', 5), nudge(null, 'dev', 'me', 30), nudge('p', 'asha', 'me', 1)];
    expect(askingMeToPay(nudges, [], 'me')).toEqual(['dev']);
    expect(askingMeToPay(nudges, [payment(6)], 'me')).toEqual(['dev']);
    expect(askingMeToPay(nudges, [payment(4)], 'me')).toEqual([]);
    expect(askingMeToPay(nudges, [payment(4, 'dev')], 'me')).toEqual(['dev']);
  });
});
