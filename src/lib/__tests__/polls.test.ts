import { describe, expect, it, jest } from '@jest/globals';

import { isPollOpen, myChoice, winners, withMyVote } from '../polls';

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

  it('shows my vote before it is saved', () => {
    const voters = (choice: string | null) => withMyVote(poll(['me', 'a'], ['b']), 'me', choice).options.map((option) => option.voters);
    expect(voters('o1')).toEqual([['a'], ['b', 'me']]);
    expect(voters(null)).toEqual([['a'], ['b']]);
    expect(voters('o0')).toEqual([['me', 'a'], ['b']]);
  });

  it('names the winner, every winner of a tie, or nobody', () => {
    expect(winners(poll(['a'], ['b', 'c'], []))).toEqual(['Dosa']);
    expect(winners(poll(['a'], ['b'], []))).toEqual(['Pizza', 'Dosa']);
    expect(winners(poll([], []))).toEqual([]);
  });
});
