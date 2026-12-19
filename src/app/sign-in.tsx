import * as Linking from 'expo-linking';
import { useState } from 'react';
import { Platform } from 'react-native';

import { Button, ErrorText, TextField } from '@/components/form';
import { Card, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

/**
 * Email sign-in with a one-time code. No passwords to forget or leak. On the web the
 * email's link also works; on the phone, typing the code keeps you inside the app.
 */
export default function SignInScreen() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const emailLooksValid = /^\S+@\S+\.\S+$/.test(email.trim());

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
          <ThemedText type="small" themeColor="textSecondary">
            Copy .env.example to .env and add your Supabase URL and anon key, then restart the app.
          </ThemedText>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen title="Huddle" subtitle="Your friend group's home base. Private and invite-only.">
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
          <Button title="Email me a code" onPress={sendCode} busy={busy} disabled={!emailLooksValid} />
        </Card>
      ) : (
        <Card title="Check your email">
          <ThemedText type="small" themeColor="textSecondary">
            We sent an email to {sentTo}. Tap the sign-in link in it on this device, or type the code if it has one.
          </ThemedText>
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
