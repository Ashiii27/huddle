import { DarkTheme, DefaultTheme, Stack, ThemeProvider, router } from 'expo-router';
import * as Linking from 'expo-linking';
import { useEffect } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View, useColorScheme } from 'react-native';

import { linkErrorFromUrl, tokensFromUrl } from '@/lib/auth-links';
import { parseInviteCode } from '@/lib/invites';
import { savePendingInvite, takePendingInvite } from '@/lib/pending-invite';
import { SessionProvider, useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';

export default function RootLayout() {
  const colorScheme = useColorScheme();
  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <SessionProvider>
        <RootNavigator />
      </SessionProvider>
    </ThemeProvider>
  );
}

/**
 * Onboarding is a chain of guards: sign in, then pick a name, then create or join a group.
 * Each screen only exists while its guard holds, so nobody can deep-link past a step.
 */
function RootNavigator() {
  const { ready, session, profile, group } = useSession();
  usePendingInvite(ready, !!session && !!profile);
  useSignInLink();

  if (!ready) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator />
      </View>
    );
  }

  // Where a blocked deep link (for example /join before sign-in) falls back to.
  const home = !session ? 'sign-in' : !profile ? 'setup' : !group ? 'welcome' : '(tabs)';

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected redirectTo={home} guard={!session}>
        <Stack.Screen name="sign-in" />
      </Stack.Protected>
      <Stack.Protected redirectTo={home} guard={!!session && !profile}>
        <Stack.Screen name="setup" />
      </Stack.Protected>
      <Stack.Protected redirectTo={home} guard={!!session && !!profile && !group}>
        <Stack.Screen name="welcome" />
      </Stack.Protected>
      <Stack.Protected redirectTo={home} guard={!!session && !!profile && !!group}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="add-expense" options={{ presentation: 'modal', headerShown: true, title: 'Add expense' }} />
        <Stack.Screen name="new-plan" options={{ presentation: 'modal', headerShown: true, title: 'New plan' }} />
        <Stack.Screen name="plan" options={{ headerShown: true, title: 'Plan' }} />
      </Stack.Protected>
      <Stack.Protected redirectTo={home} guard={!!session && !!profile}>
        <Stack.Screen name="join" />
      </Stack.Protected>
      <Stack.Screen name="privacy" options={{ headerShown: true, title: 'Privacy' }} />
    </Stack>
  );
}

/**
 * An invite link can arrive before the person has an account. Remember its code, and open
 * the join screen once they're signed in and have a name.
 */
function usePendingInvite(ready: boolean, onboarded: boolean) {
  const url = Linking.useLinkingURL();

  useEffect(() => {
    // Once onboarded, the router opens /join itself; only remember codes it can't open yet.
    if (!ready || onboarded) return;
    if (!url || !/\/join(\?|$)/.test(url.split('#')[0])) return;
    const code = parseInviteCode(url);
    if (code) savePendingInvite(code).catch(() => {});
  }, [url, ready, onboarded]);

  useEffect(() => {
    if (!onboarded) return;
    takePendingInvite()
      .then((code) => {
        if (code) router.push({ pathname: '/join', params: { code } });
      })
      .catch(() => {});
  }, [onboarded]);
}

/**
 * On Android, the sign-in link in the email opens `huddle://#access_token=...`. Start the
 * session from it. (On the web, supabase-js reads the link itself: detectSessionInUrl.)
 */
function useSignInLink() {
  const url = Linking.useLinkingURL();

  useEffect(() => {
    if (Platform.OS === 'web' || !url) return;
    const tokens = tokensFromUrl(url);
    if (tokens) {
      supabase.auth.setSession(tokens).catch((error) => console.warn('Sign-in link failed', error));
      return;
    }
    const linkError = linkErrorFromUrl(url);
    if (linkError) console.warn('Sign-in link failed:', linkError);
  }, [url]);
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
