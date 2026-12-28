import { describe, expect, it, jest } from '@jest/globals';

import { joinedText, sortStatuses, untilText } from '../statuses';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

const now = new Date('2026-12-28T12:00:00Z');
const status = (id: string, userId: string, joinable: boolean, minutes: number) => ({
  id, userId, emoji: '☕', words: null, joinable, endsAt: new Date(now.getTime() + minutes * 60_000), joined: [], reactions: [],
});

describe('sortStatuses', () => {
  it('splits out mine and puts things to join first', () => {
    const { mine, friends } = sortStatuses([status('a', 'dev', false, 5), status('b', 'me', true, 5), status('c', 'asha', true, 9)], 'me', now);
    expect(mine?.id).toBe('b');
    expect(friends.map((friend) => friend.id)).toEqual(['c', 'a']);
  });

  it('drops anything that has ended', () => {
    expect(sortStatuses([status('a', 'dev', true, 0), status('b', 'me', true, -1)], 'me', now)).toEqual({ mine: null, friends: [] });
  });
});

describe('untilText', () => {
  it('says so when it runs into tomorrow', () => {
    const evening = new Date(2026, 11, 31, 22);
    expect(untilText(new Date(2026, 11, 31, 23), evening)).not.toContain('tomorrow');
    expect(untilText(new Date(2027, 0, 1, 1), evening)).toContain('tomorrow');
  });
});

describe('joinedText', () => {
  const text = (...joined: string[]) => joinedText(joined, 'me', (id) => id.toUpperCase());

  it('reads naturally for any number of people', () => {
    expect(text()).toBeNull();
    expect(text('me')).toBe("You're in");
    expect(text('dev')).toBe('DEV is in');
    expect(text('dev', 'me')).toBe('You and DEV are in');
    expect(text('dev', 'asha', 'ravi')).toBe('DEV, ASHA and RAVI are in');
  });
});
