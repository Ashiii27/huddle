import { describe, expect, it } from '@jest/globals';

import { inviteStatusMessage, inviteUrl, parseInviteCode } from '../invites';

const CODE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'; // 26 base32 characters

describe('parseInviteCode', () => {
  it('accepts a bare code', () => {
    expect(parseInviteCode(CODE)).toBe(CODE);
  });

  it('normalises case, spaces and dashes', () => {
    expect(parseInviteCode('  abcd-efgh ijkl-mnop-qrst-uvwx-yz ')).toBe(CODE);
  });

  it('pulls the code out of an invite link', () => {
    expect(parseInviteCode(inviteUrl(CODE))).toBe(CODE);
    expect(parseInviteCode(`huddle://join?code=${CODE.toLowerCase()}`)).toBe(CODE);
    expect(parseInviteCode(`https://example.com/huddle/join?x=1&code=${CODE}#top`)).toBe(CODE);
  });

  it('rejects anything that is not a 26-character base32 code', () => {
    expect(parseInviteCode('')).toBeNull();
    expect(parseInviteCode('ABC')).toBeNull();
    expect(parseInviteCode(CODE + 'A')).toBeNull();
    expect(parseInviteCode(CODE.slice(0, 25) + '1')).toBeNull(); // 1 is not base32
    expect(parseInviteCode('https://example.com/huddle/join')).toBeNull();
  });
});

describe('inviteUrl', () => {
  it('builds a web link that opens on any phone', () => {
    expect(inviteUrl(CODE)).toBe(`https://ashiii27.github.io/huddle/join?code=${CODE}`);
  });
});

describe('inviteStatusMessage', () => {
  it('explains every refusal', () => {
    for (const status of ['invalid', 'expired', 'revoked', 'full', 'rate_limited'] as const) {
      expect(inviteStatusMessage(status).length).toBeGreaterThan(10);
    }
  });
});
