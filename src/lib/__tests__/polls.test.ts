import { describe, expect, it, jest } from '@jest/globals';

import { isPollOpen, myChoice, winners } from '../polls';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

const closesAt = new Date('2026-12-28T12:00:00Z');
const poll = (...voters: string[][]) => ({
  id: 'p', question: 'Food?', createdBy: 'dev', closesAt,
  options: voters.map((list, index) => ({ id: `o${index}`, label: ['Pizza', 'Dosa', 'Momos'][index], voters: list })),
});

describe('polls', () => {
  it('closes exactly on time', () => {
    expect(isPollOpen(poll([]), new Date(closesAt.getTime() - 1))).toBe(true);
    expect(isPollOpen(poll([]), closesAt)).toBe(false);
  });

  it('finds my vote', () => {
    expect(myChoice(poll(['a'], ['me']), 'me')).toBe('o1');
    expect(myChoice(poll(['a'], []), 'me')).toBeNull();
  });

  it('names the winner, every winner of a tie, or nobody', () => {
    expect(winners(poll(['a'], ['b', 'c'], []))).toEqual(['Dosa']);
    expect(winners(poll(['a'], ['b'], []))).toEqual(['Pizza', 'Dosa']);
    expect(winners(poll([], []))).toEqual([]);
  });
});
