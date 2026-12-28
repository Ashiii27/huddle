import { describe, expect, it, jest } from '@jest/globals';

import { toPeople } from '../people';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

const row = (user_id: string, extra = {}) => ({ user_id, role: 'member' as const, left_at: null, nickname: null, title: null, ...extra });

describe('toPeople', () => {
  it('shows the nickname and keeps the real name', () => {
    const [dev] = toPeople([row('dev', { nickname: 'Chef', title: 'Always late' })], [{ id: 'dev', name: 'Dev', upi_id: 'dev@upi' }]);
    expect(dev).toMatchObject({ name: 'Chef', realName: 'Dev', title: 'Always late', upiId: 'dev@upi', active: true });
  });

  it('uses the real name without one', () => {
    expect(toPeople([row('dev')], [{ id: 'dev', name: 'Dev', upi_id: null }])[0].name).toBe('Dev');
  });

  it('drops the nickname and title of someone who left', () => {
    const [erin] = toPeople([row('erin', { nickname: 'Dev', title: 'Boss', left_at: '2026-12-01' })], [{ id: 'erin', name: 'Erin', upi_id: null }]);
    expect(erin).toMatchObject({ name: 'Erin', title: null, active: false });
  });

  it('copes with someone who has no profile yet', () => {
    expect(toPeople([row('new')], [])[0].name).toBe('New member');
  });
});
