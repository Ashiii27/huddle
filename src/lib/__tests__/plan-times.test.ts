import { describe, expect, it } from '@jest/globals';

import { bestOption, nextDays, slotsOn } from '../plan-times';

describe('nextDays', () => {
  it('starts today and crosses the end of a month and year', () => {
    const days = nextDays(new Date(2026, 11, 30, 18, 45), 4);
    expect(days.map((day) => [day.getFullYear(), day.getMonth(), day.getDate(), day.getHours()])).toEqual([
      [2026, 11, 30, 0],
      [2026, 11, 31, 0],
      [2027, 0, 1, 0],
      [2027, 0, 2, 0],
    ]);
  });
});

describe('slotsOn', () => {
  const now = new Date(2026, 11, 30, 16, 0);

  it('leaves out times that have passed today', () => {
    expect(slotsOn(new Date(2026, 11, 30), now).map((slot) => slot.getHours())).toEqual([19, 21]);
  });

  it('offers every time on a later day', () => {
    expect(slotsOn(new Date(2026, 11, 31), now)).toHaveLength(5);
  });
});

describe('bestOption', () => {
  it('picks the most votes, and the first of a tie', () => {
    const options = [
      { id: 'a', voters: ['x'] },
      { id: 'b', voters: ['x', 'y'] },
      { id: 'c', voters: ['y', 'z'] },
    ];
    expect(bestOption(options)?.id).toBe('b');
  });

  it('has no favourite before anyone votes', () => {
    expect(bestOption([{ voters: [] }])).toBeNull();
    expect(bestOption([])).toBeNull();
  });
});
