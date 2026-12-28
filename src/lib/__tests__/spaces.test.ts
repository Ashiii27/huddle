import { describe, expect, it, jest } from '@jest/globals';

import { unusedIdeas } from '../spaces';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

describe('unusedIdeas', () => {
  const space = (name: string) => ({ id: name, name, emoji: 'x', createdBy: 'dev' });

  it('suggests only what the group does not have, whatever the capitals', () => {
    expect(unusedIdeas([]).map((idea) => idea.name)).toEqual(['Trips', 'Food', 'Memes', 'Films']);
    expect(unusedIdeas([space('trips'), space('FILMS'), space('Work')]).map((idea) => idea.name)).toEqual(['Food', 'Memes']);
  });
});
