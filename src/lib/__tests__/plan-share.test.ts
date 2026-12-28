import { describe, expect, it, jest } from '@jest/globals';

import { planIdFromUrl, planMessage, planUrl, whatsAppUrl } from '../plan-share';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

const id = '0b8f5a52-6c1e-4d0a-9a53-0c8f1f7f2a11';
const now = new Date(2026, 11, 28, 12);
const time = { id: 't', startsAt: new Date(2026, 11, 30, 19), voters: [] };
const place = { id: 'x', place: 'Toit', voters: [] };
const plan = {
  id, title: 'Dinner & drinks', createdBy: 'dev', createdAt: now, votesCloseAt: null,
  times: [time], places: [place], answered: [], confirmedTime: null, confirmedPlace: null,
};

describe('planIdFromUrl', () => {
  it('reads the links Huddle makes, on the web and in the app', () => {
    expect(planIdFromUrl(planUrl(id))).toBe(id);
    expect(planIdFromUrl(`huddle:///plan?id=${id}`)).toBe(id);
    expect(planIdFromUrl(`https://x.test/huddle/plan/?utm=1&id=${id}#top`)).toBe(id);
  });

  it('ignores other links and bad ids', () => {
    expect(planIdFromUrl(`https://x.test/join?id=${id}`)).toBeNull();
    expect(planIdFromUrl(`https://x.test/new-plan?id=${id}`)).toBeNull();
    expect(planIdFromUrl('https://x.test/plan?id=../money')).toBeNull();
    expect(planIdFromUrl('https://x.test/plan')).toBeNull();
  });
});

describe('planMessage', () => {
  it('asks for answers while voting is open', () => {
    expect(planMessage(plan, now)).toContain('Dinner & drinks: when works for you?');
  });

  it('says when and where once confirmed', () => {
    const message = planMessage({ ...plan, confirmedTime: time, confirmedPlace: place }, now);
    expect(message).toMatch(/^Dinner & drinks is on: .*30 Dec.* at Toit\.\n/);
    expect(message).toContain(planUrl(id));
  });

  it('does not ask for answers after the deadline', () => {
    expect(planMessage({ ...plan, votesCloseAt: new Date(2026, 11, 28, 11) }, now)).toContain('voting has closed');
  });

  it('survives being put in a WhatsApp link', () => {
    const message = planMessage(plan, now);
    expect(new URL(whatsAppUrl(message)).searchParams.get('text')).toBe(message);
  });
});
