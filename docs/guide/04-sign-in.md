# 4. Signing in

## Why no passwords

Passwords get reused, forgotten and leaked, and then you need reset emails. Huddle has two ways in, and both
end with the same thing: a **session**, which is a short-lived access token plus a refresh token that gets new
ones.

- **Email link:** if you can open the email, you own the address.
- **Google:** Google says who you are.

The reasoning is in [ADR 0003](../adr/0003-sign-in-methods.md). The screen is
[`src/app/sign-in.tsx`](../../src/app/sign-in.tsx).

## Function by function

**`SlipsOnADesk`** is the picture at the top: a bill, a question and a friend who's up for chai. It's built from the app's own
`Card`s, so it says what Huddle is before you've read a word, and it changes with the design. It carries no information, so screen
readers skip it.

**`sendCode`** asks Supabase to email a link. It follows a pattern you'll see in every form: set `busy`, clear
the old error, do the thing, clear `busy`, show any error.

**`signInRedirectUrl`** decides where the link should land. On the web that's the site. On Android it's
`huddle://`, which opens the app.

<!-- from: src/app/sign-in.tsx -->
```tsx
function signInRedirectUrl(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return `${window.location.origin}${process.env.EXPO_BASE_URL ?? ''}/`;
```

**`signInWithGoogle`** differs by platform:

- On the *web*, the whole page goes to Google and comes back. The function simply ends.
- On *Android*, we open Google in a browser inside the app and wait. When it returns, we read the tokens from
  the address and start the session ourselves.

**`verifyCode`** is for emails that contain a 6-digit code instead of a link.

**`friendlyAuthError`** turns "For security purposes, you can only request this after 49 seconds" into a
sentence a person would say. Never show people raw errors when you know what they mean.

## Reading tokens from a link

[`src/lib/auth-links.ts`](../../src/lib/auth-links.ts) has two small functions, **`tokensFromUrl`** and **`linkErrorFromUrl`**:

<!-- from: src/lib/auth-links.ts -->
```ts
export function tokensFromUrl(url: string): LinkTokens | null {
  const hashIndex = url.indexOf('#');
  if (hashIndex === -1) return null;
  const params = new URLSearchParams(url.slice(hashIndex + 1));
  const access_token = params.get('access_token');
  const refresh_token = params.get('refresh_token');
  if (!access_token || !refresh_token) return null;
  return { access_token, refresh_token };
```

The tokens come after a `#`. Browsers never send that part to a server, so they can't end up in a server's log.
**`linkErrorFromUrl`** reads the same place for messages like "link expired".

These are **pure functions**: text in, answer out, no network. That makes them easy to test, which is why
they're in `lib` and not buried in the screen.

## The session

[`src/lib/session.tsx`](../../src/lib/session.tsx) answers "who is signed in, and what's their group?" for every
screen.

**`loadUserData`** fetches your profile and your newest group together. `Promise.all` starts both requests at
once instead of one after the other.

**`SessionProvider`** wraps the whole app. It:

1. Reads the saved session when the app opens.
2. Listens for sign-in and sign-out.
3. Loads your data whenever the user changes.
4. Keeps `ready` false until it knows, so you never see the sign-in screen flash by.

**`useSession`** is how a screen reads it. It throws if it's used outside the provider, so the mistake shows up
immediately and not as a mysterious `undefined`.

Notice this shape inside the effects:

<!-- from: src/lib/session.tsx -->
```tsx
    let active = true;
    supabase.auth.getSession().then(({ data: { session: stored } }) => {
      if (active) setSession(stored);
      if (active && !stored) setReady(true);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((event, next) => {
```

If the component disappears before the answer arrives, `active` is false and the late answer is ignored. You'll
see it everywhere data is loaded.

## The 404 bug

The email arrived. The link opened a "page not found".

Sign-in had worked, and the redirect was wrong. We hadn't said where to return, so Supabase guessed from the
browser's `Referer` header. Browsers shorten that to the domain, dropping `/huddle/`, and nothing lives at the
root. Passing `emailRedirectTo` every time fixed it.

Then it *still* failed, because the browser was running a cached copy of the old site.

**Lessons:** always say exactly where to return. And after a deploy, hard-refresh before deciding a fix didn't
work.

The privacy page, [`privacy.tsx`](../../src/app/privacy.tsx), is a handful of **`Paragraph`**s on the desk. There's nothing to do on it, so
there's no paper.

## Exercise

`emailLooksValid` uses a very loose pattern. Find an address it accepts that isn't real. Now decide: is that a
problem? (Hint: what happens if the email never arrives?)
