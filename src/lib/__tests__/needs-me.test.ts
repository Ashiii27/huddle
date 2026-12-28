import { describe, expect, it } from '@jest/globals';

import { needsMe } from '@/lib/needs-me';
import type { Plan } from '@/lib/plans';
import type { Poll } from '@/lib/polls';

const now = new Date('2026-12-28T12:00:00Z');
const later = new Date('2026-12-30T12:00:00Z');
const plan = (id: string, more: Partial<Plan> = {}): Plan => ({
  id,
  title: id,
  createdBy: 'asha',
  createdAt: now,
  votesCloseAt: null,
  times: [{ id: `${id}-time`, startsAt: later, voters: [] }],
  places: [],
  answered: [],
  confirmedTime: null,
  confirmedPlace: null,
  ...more,
});
const poll = (id: string, voters: string[] = [], closesAt = later): Poll => ({
  id,
  question: id,
  createdBy: 'asha',
  closesAt,
  options: [{ id: `${id}-a`, label: 'A', voters }],
});
const nudge = (planId: string | null, to = 'me') => ({ id: `n-${planId}`, planId, from: 'asha', to, createdAt: now });
const payment = { from: 'me', to: 'ravi', amountPaise: 113000 };
const nothing = { plans: [], polls: [], payments: [], nudges: [], askers: [], votedHere: [], me: 'me', now };
const keys = (input: Partial<Parameters<typeof needsMe>[0]>) => needsMe({ ...nothing, ...input }).map((need) => need.key);

describe('needsMe', () => {
  it('is empty when nothing is waiting', () => {
    expect(keys({})).toEqual([]);
  });

  it('puts plans first, then money, then polls', () => {
    expect(keys({ polls: [poll('food')], payments: [payment], plans: [plan('trek')] })).toEqual(['plan-trek', 'owe', 'poll-food']);
  });

  it('puts whatever a friend nudged me about on top', () => {
    expect(keys({ plans: [plan('film'), plan('trek')], nudges: [nudge('trek')] })).toEqual(['plan-trek', 'plan-film']);
    expect(keys({ plans: [plan('trek')], payments: [payment], askers: ['ravi'] })).toEqual(['owe', 'plan-trek']);
  });

  it('ignores a nudge meant for someone else', () => {
    expect(keys({ plans: [plan('film'), plan('trek')], nudges: [nudge('trek', 'dev')] })).toEqual(['plan-film', 'plan-trek']);
  });

  it('leaves out what I have answered, voted on or can no longer change', () => {
    expect(
      keys({
        plans: [plan('answered', { answered: ['me'] }), plan('closed', { votesCloseAt: new Date('2026-12-28T11:00:00Z') })],
        polls: [poll('voted', ['me']), poll('over', [], new Date('2026-12-28T11:00:00Z'))],
      }),
    ).toEqual([]);
  });

  it('keeps a poll I voted on just now, so I can see the result', () => {
    expect(keys({ polls: [poll('food', ['me'])], votedHere: ['food'] })).toEqual(['poll-food']);
  });
});
