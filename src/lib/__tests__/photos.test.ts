import { describe, expect, it, jest } from '@jest/globals';

import { byMonth, gridRows, timeLeft } from '../photos';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

describe('byMonth', () => {
  it('starts a new month only when the month or year changes', () => {
    const photo = (id: string, date: string) => ({
      id, author: 'dev', caption: null, createdAt: new Date(date), expiresAt: null, source: null, comments: 0, reactions: [],
    });
    const months = byMonth([photo('a', '2026-12-20T12:00:00'), photo('b', '2026-12-02T12:00:00'), photo('c', '2025-12-30T12:00:00')]);
    expect(months.map(({ month, photos }) => [month, photos.length])).toEqual([['December 2026', 2], ['December 2025', 1]]);
    expect(byMonth([])).toEqual([]);
  });
});

describe('gridRows', () => {
  it('puts what is left over first, so no row ends in a gap', () => {
    const shape = (count: number) => gridRows(Array.from({ length: count }, (_, index) => index)).map((row) => row.length);
    expect([0, 1, 2, 3, 4, 5, 6, 9].map(shape)).toEqual([[], [1], [2], [3], [1, 3], [2, 3], [3, 3], [3, 3, 3]]);
  });

  it('keeps every photo, in order', () => {
    expect(gridRows([1, 2, 3, 4, 5]).flat()).toEqual([1, 2, 3, 4, 5]);
  });
});

describe('timeLeft', () => {
  const now = new Date('2026-12-28T12:00:00Z');
  const inMinutes = (minutes: number) => timeLeft(new Date(now.getTime() + minutes * 60_000), now);

  it('rounds hours down, so it never promises more than there is', () => {
    expect(inMinutes(24 * 60)).toBe('24 h left');
    expect(inMinutes(119)).toBe('1 h left');
  });

  it('counts the last hour in minutes, and never says zero', () => {
    expect(inMinutes(59)).toBe('59 min left');
    expect(inMinutes(0.2)).toBe('1 min left');
    expect(timeLeft(null, now)).toBe('Kept');
    expect(inMinutes(-5)).toBe('1 min left');
  });
});
