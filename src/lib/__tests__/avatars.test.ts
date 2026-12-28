import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { loadAvatars } from '../avatars';

const mockSign = jest.fn<(paths: string[]) => Promise<{ data: { path: string; signedUrl: string }[] | null }>>();
jest.mock('@/lib/supabase', () => ({ supabase: { storage: { from: () => ({ createSignedUrls: (paths: string[]) => mockSign(paths) }) } } }));

const MINUTE = 60_000;

describe('loadAvatars', () => {
  beforeEach(() => {
    mockSign.mockReset();
    mockSign.mockImplementation(async (paths) => ({ data: paths.map((path) => ({ path, signedUrl: `https://files.test/${path}` })) }));
  });

  it('asks once, then only for new ones, until the links are about to stop working', async () => {
    await loadAvatars(['a.jpg'], 0);
    const both = await loadAvatars(['a.jpg', 'b.jpg'], 10 * MINUTE);
    expect(both.get('a.jpg')?.uri).toBe('https://files.test/a.jpg');
    expect(mockSign.mock.calls).toEqual([[['a.jpg']], [['b.jpg']]]);
    await loadAvatars(['a.jpg', 'b.jpg'], 55 * MINUTE);
    expect(mockSign).toHaveBeenLastCalledWith(['a.jpg']);
  });

  it('asks nothing when nobody has a picture', async () => {
    expect((await loadAvatars([], 0)).size).toBe(0);
    expect(mockSign).not.toHaveBeenCalled();
  });

  it('leaves out a picture it cannot get', async () => {
    mockSign.mockResolvedValue({ data: null });
    expect((await loadAvatars(['broken.jpg'], 0)).size).toBe(0);
  });
});
