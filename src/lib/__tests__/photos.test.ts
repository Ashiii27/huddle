import { describe, expect, it, jest } from '@jest/globals';

import { timeLeft } from '../photos';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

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
    expect(inMinutes(-5)).toBe('1 min left');
  });
});
