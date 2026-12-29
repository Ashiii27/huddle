import { describe, expect, it, jest } from '@jest/globals';

import { groupReactions, reactionSummary, withMyReaction } from '../reactions';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

const reactions = [
  { emoji: '😂', userId: 'dev' },
  { emoji: '❤️', userId: 'asha' },
  { emoji: '😂', userId: 'me' },
];

describe('reactions', () => {
  it('groups them in a fixed order, so they do not jump around', () => {
    expect(groupReactions(reactions)).toEqual([
      { emoji: '❤️', users: ['asha'] },
      { emoji: '😂', users: ['dev', 'me'] },
    ]);
  });

  it('sums them up in one line', () => {
    expect(reactionSummary(reactions)).toBe('❤️ 1 😂 2');
    expect(reactionSummary([])).toBe('');
  });

  it('shows mine before it is saved, without moving the others', () => {
    const asha = { userId: 'asha', emoji: '🔥' };
    const mine = { userId: 'me', emoji: '😂' };
    expect(withMyReaction([asha], 'me', '😂')).toEqual([asha, mine]);
    expect(withMyReaction([mine, asha], 'me', '🔥')).toEqual([{ userId: 'me', emoji: '🔥' }, asha]);
    expect(withMyReaction([mine, asha], 'me', null)).toEqual([asha]);
    expect(withMyReaction([asha], undefined, '😂')).toEqual([asha]);
  });
});
