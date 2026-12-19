/**
 * Invite links. Codes are 128-bit random values, base32 encoded (26 characters), minted by
 * the `create_invite` database function. Only their sha256 is stored, so a code can be shown
 * exactly once, right after it is created.
 */

/** Where the web app lives. Invite links point here so they open on any phone. */
export const WEB_APP_URL = (process.env.EXPO_PUBLIC_WEB_URL ?? 'https://ashiii27.github.io/huddle').replace(/\/+$/, '');

const CODE_PATTERN = /^[A-Z2-7]{26}$/;

export type InviteStatus = 'ok' | 'invalid' | 'expired' | 'revoked' | 'full' | 'rate_limited';

export function inviteUrl(code: string): string {
  return `${WEB_APP_URL}/join?code=${encodeURIComponent(code)}`;
}

/**
 * Accepts whatever a friend pastes: a full invite link, a `huddle://join?code=` link, or the
 * bare code with stray spaces, dashes or lower case. Returns the normalised code, or null.
 */
export function parseInviteCode(input: string): string | null {
  const trimmed = input.trim();
  if (trimmed === '') return null;

  let candidate = trimmed;
  const match = /[?&]code=([^&#\s]+)/i.exec(trimmed);
  if (match) {
    candidate = decodeURIComponent(match[1]);
  } else if (/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)) {
    return null; // a link without a code
  }

  const code = candidate.replace(/[\s-]/g, '').toUpperCase();
  return CODE_PATTERN.test(code) ? code : null;
}

export function inviteStatusMessage(status: InviteStatus): string {
  switch (status) {
    case 'ok':
      return 'This invite works.';
    case 'invalid':
      return "That invite link doesn't exist. Check you copied all of it.";
    case 'expired':
      return 'This invite has expired. Ask for a new link.';
    case 'revoked':
      return 'This invite was cancelled by the group owner. Ask for a new link.';
    case 'full':
      return 'This invite has been used the maximum number of times. Ask for a new link.';
    case 'rate_limited':
      return 'Too many wrong invite codes. Try again in an hour.';
  }
}
