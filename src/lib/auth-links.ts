/**
 * Sign-in links from email. On Android the link in the default Supabase email redirects to
 * `huddle://...#access_token=...&refresh_token=...`, which opens the app. This pulls the
 * tokens out of that URL so the app can start the session.
 */
export type LinkTokens = { access_token: string; refresh_token: string };

export function tokensFromUrl(url: string): LinkTokens | null {
  const hashIndex = url.indexOf('#');
  if (hashIndex === -1) return null;
  const params = new URLSearchParams(url.slice(hashIndex + 1));
  const access_token = params.get('access_token');
  const refresh_token = params.get('refresh_token');
  if (!access_token || !refresh_token) return null;
  return { access_token, refresh_token };
}

/** Supabase puts link errors (expired, already used) in the fragment too. */
export function linkErrorFromUrl(url: string): string | null {
  const hashIndex = url.indexOf('#');
  if (hashIndex === -1) return null;
  const params = new URLSearchParams(url.slice(hashIndex + 1));
  return params.get('error_description');
}
