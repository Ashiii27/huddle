import { describe, expect, it } from '@jest/globals';

import { linkErrorFromUrl, tokensFromUrl } from '../auth-links';

describe('tokensFromUrl', () => {
  it('reads tokens from the fragment of a sign-in redirect', () => {
    expect(tokensFromUrl('huddle://#access_token=abc&expires_in=3600&refresh_token=def&token_type=bearer&type=magiclink')).toEqual({
      access_token: 'abc',
      refresh_token: 'def',
    });
  });

  it('ignores URLs without both tokens', () => {
    expect(tokensFromUrl('huddle://join?code=ABC')).toBeNull();
    expect(tokensFromUrl('huddle://#access_token=abc')).toBeNull();
    expect(tokensFromUrl('huddle://?access_token=abc&refresh_token=def')).toBeNull();
  });
});

describe('linkErrorFromUrl', () => {
  it('reads the error Supabase sends for a used or expired link', () => {
    expect(linkErrorFromUrl('huddle://#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired')).toBe(
      'Email link is invalid or has expired',
    );
    expect(linkErrorFromUrl('huddle://')).toBeNull();
  });
});
