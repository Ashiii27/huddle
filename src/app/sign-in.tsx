import { useLocalSearchParams } from 'expo-router';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { Button, ErrorText, TextField } from '@/components/form';
import { Icon } from '@/components/icon';
import { RowLink } from '@/components/row-link';
import { Card, Screen, Section, Tear } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { tokensFromUrl } from '@/lib/auth-links';
import { useSession } from '@/lib/session';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

/** What's inside, before you've signed in: a few slips like the ones friends pass around. Only a picture, so screen readers skip it. */
function SlipsOnADesk() {
  return (
    <View style={styles.desk} aria-hidden importantForAccessibility="no-hide-descendants">
      <View style={[styles.slip, styles.poll]}>
        <Card paper="yellow">
          <ThemedText type="heading">Pizza or dosa?</ThemedText>
          <ThemedText type="small">Dosa is winning</ThemedText>
        </Card>
      </View>
      <View style={[styles.slip, styles.bill]}>
        <Card paper="pink">
          <ThemedText type="small">You owe Dev</ThemedText>
          <ThemedText type="headline">₹240</ThemedText>
        </Card>
      </View>
      <View style={[styles.slip, styles.chai]}>
        <Card paper="green">
          <ThemedText type="strong">☕ Up for chai</ThemedText>
          <ThemedText type="small">Asha is around</ThemedText>
        </Card>
      </View>
    </View>
  );
}

function DemoButton() {
  const { startDemo } = useSession();
  return (
    <Section title="Just looking?">
      <ThemedText>See Huddle with a made-up group. No account needed.</ThemedText>
      <Button title="Try the demo" variant="secondary" onPress={startDemo} />
    </Section>
  );
}

/**
 * Passwordless sign-in: a one-time email link (or code), or Google. No passwords to forget
 * or leak. Both end with the same Supabase session.
 */
export default function SignInScreen() {
  const { startDemo } = useSession();
  // A link ending in /sign-in?demo=1 opens the demo straight away.
  const { demo } = useLocalSearchParams<{ demo?: string }>();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const emailLooksValid = /^\S+@\S+\.\S+$/.test(email.trim());

  useEffect(() => {
    if (demo) startDemo();
  }, [demo, startDemo]);

  async function sendCode() {
    setBusy(true);
    setError(null);
    const address = email.trim().toLowerCase();
    const { error: sendError } = await supabase.auth.signInWithOtp({
      email: address,
      options: { emailRedirectTo: signInRedirectUrl() },
    });
    setBusy(false);
    if (sendError) {
      setError(friendlyAuthError(sendError.message));
      return;
    }
    setSentTo(address);
    setCode('');
  }

  async function signInWithGoogle() {
    setBusy(true);
    setError(null);
    const redirectTo = signInRedirectUrl();
    const { data, error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      // On the web the browser leaves for Google and comes back to the app.
      // On Android we open Google in an in-app browser and read the tokens it returns.
      options: { redirectTo, skipBrowserRedirect: Platform.OS !== 'web' },
    });
    if (oauthError || !data.url) {
      setBusy(false);
      setError(oauthError?.message ?? 'Could not start Google sign-in.');
      return;
    }
    if (Platform.OS === 'web') return;

    const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    const tokens = result.type === 'success' ? tokensFromUrl(result.url) : null;
    if (tokens) {
      const { error: sessionError } = await supabase.auth.setSession(tokens);
      if (sessionError) setError(sessionError.message);
    } else if (result.type === 'success') {
      setError('Google sign-in did not finish. Try again.');
    }
    setBusy(false);
  }

  async function verifyCode() {
    if (!sentTo) return;
    setBusy(true);
    setError(null);
    const { error: verifyError } = await supabase.auth.verifyOtp({ email: sentTo, token: code.trim(), type: 'email' });
    setBusy(false);
    // On success the session listener swaps this screen out.
    if (verifyError) setError(friendlyAuthError(verifyError.message));
  }

  if (!isSupabaseConfigured) {
    return (
      <Screen title="Huddle" subtitle="Your friend group's home base.">
        <Card title="Backend not connected">
          <ThemedText type="small">
            Copy .env.example to .env and add your Supabase URL and anon key, then restart the app.
          </ThemedText>
        </Card>
        <DemoButton />
      </Screen>
    );
  }

  return (
    <Screen title="Huddle" subtitle="Your friend group's home base. Private and invite-only.">
      {sentTo === null ? <SlipsOnADesk /> : null}
      {sentTo === null ? (
        <Card title="Sign in or sign up">
          <TextField
            label="Email"
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            inputMode="email"
            returnKeyType="send"
            onSubmitEditing={() => emailLooksValid && sendCode()}
          />
          <ErrorText>{error}</ErrorText>
          <Button title="Email me a sign-in link" onPress={sendCode} busy={busy} disabled={!emailLooksValid} />
          <Tear />
          <Button title="Continue with Google" variant="secondary" onPress={signInWithGoogle} busy={busy} />
        </Card>
      ) : (
        <Card>
          <ThemedText type="headline" accessibilityRole="header">
            Check your email
          </ThemedText>
          <ThemedText>
            We sent an email to <ThemedText type="strong">{sentTo}</ThemedText>. Tap the sign-in link in it on this device, or type the code if it has one.
          </ThemedText>
          <Tear />
          <TextField
            label="Code"
            value={code}
            onChangeText={(text) => setCode(text.replace(/\D/g, ''))}
            placeholder="123456"
            keyboardType="number-pad"
            inputMode="numeric"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            maxLength={10}
            returnKeyType="done"
            onSubmitEditing={() => code.length >= 6 && verifyCode()}
          />
          <ErrorText>{error}</ErrorText>
          <Button title="Sign in" onPress={verifyCode} busy={busy} disabled={code.length < 6} />
          <Button
            title="Use a different email"
            variant="secondary"
            onPress={() => {
              setSentTo(null);
              setError(null);
            }}
          />
        </Card>
      )}
      <DemoButton />
      <RowLink href="/privacy" label="Privacy. What Huddle keeps, and who can see it" lead={<Icon name="lock" color="textSecondary" />}>
        <ThemedText type="small">What Huddle keeps, and who can see it</ThemedText>
      </RowLink>
    </Screen>
  );
}

/**
 * Where the email's sign-in link should land. Without this, Supabase falls back to the
 * page's Referer, which browsers trim to the bare origin (https://ashiii27.github.io/), and
 * the web app lives under /huddle/, so the link ended on a GitHub Pages 404.
 * On Android the link comes back into the app instead (useSignInLink in _layout).
 */
function signInRedirectUrl(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return `${window.location.origin}${process.env.EXPO_BASE_URL ?? ''}/`;
  }
  return Linking.createURL('/');
}

function friendlyAuthError(message: string): string {
  if (/rate limit|too many|security purposes/i.test(message)) {
    return 'Too many emails were sent just now. Wait a minute and try again.';
  }
  if (/expired|invalid/i.test(message)) return 'That code is wrong or has expired. Check the latest email.';
  return message;
}

const styles = StyleSheet.create({
  // Never wider than a phone, so the slips stay in one heap.
  desk: { height: 198, width: '100%', maxWidth: 330, alignSelf: 'center', marginVertical: Spacing.one },
  slip: { position: 'absolute' },
  bill: { left: 0, top: 76, width: 130, transform: [{ rotate: '-4deg' }] },
  poll: { right: 0, top: 0, width: 196, transform: [{ rotate: '3deg' }] },
  chai: { right: 6, top: 112, width: 164, transform: [{ rotate: '-1.5deg' }] },
});
