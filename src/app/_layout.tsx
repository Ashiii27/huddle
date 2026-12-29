import '@/global.css';

import { useFonts } from 'expo-font';
import * as Linking from 'expo-linking';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, router } from 'expo-router';
import { useEffect, type ReactNode } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';

import { BackArrow } from '@/components/back-arrow';
import { DemoBar } from '@/components/demo-bar';
import { FontFiles, Fonts } from '@/constants/theme';
import { InkProvider, useTheme } from '@/hooks/use-theme';
import { linkErrorFromUrl, tokensFromUrl } from '@/lib/auth-links';
import { parseInviteCode } from '@/lib/invites';
import { savePending, takePending } from '@/lib/pending-link';
import { planIdFromUrl } from '@/lib/plan-share';
import { SessionProvider, useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';

// Opening a shared plan link directly still leaves Home underneath, so there's a way back.
export const unstable_settings = { anchor: '(tabs)' };

export default function RootLayout() {
  return (
    <SessionProvider>
      <GroupInk>
        <RootNavigator />
      </GroupInk>
    </SessionProvider>
  );
}

/** Prints the whole app in the group's colour, or in Huddle's own before you're in one. */
function GroupInk({ children }: { children: ReactNode }) {
  const { group } = useSession();
  return <InkProvider color={group?.color}>{children}</InkProvider>;
}

/**
 * Onboarding is a chain of guards: sign in, then pick a name, then create or join a group.
 * Each screen only exists while its guard holds, so nobody can deep-link past a step.
 */
function RootNavigator() {
  const { ready, session, profile, group, isDemo } = useSession();
  const theme = useTheme();
  // If the fonts can't be loaded, the phone's own are better than an empty screen.
  const [fontsLoaded, fontsFailed] = useFonts(FontFiles);
  usePendingInvite(ready, !!session && !!profile);
  usePendingPlan(ready, !!session && !!profile && !!group);
  useSignInLink();

  if (!ready || !(fontsLoaded || fontsFailed)) {
    return (
      // On the web, global.css colours the desk. It knows about dark mode before this code has started.
      <View style={[styles.loading, Platform.OS !== 'web' && { backgroundColor: theme.desk }]}>
        <ActivityIndicator color={theme.ink} accessibilityLabel="Loading" />
      </View>
    );
  }

  // Where a blocked deep link (for example /join before sign-in) falls back to.
  const home = !session ? 'sign-in' : !profile ? 'setup' : !group ? 'welcome' : '(tabs)';

  const screens = (
    <Stack
      screenOptions={{
        headerShown: false,
        // The page has its own big title. The one set below names the browser tab.
        headerTitle: '',
        headerTintColor: theme.text,
        headerStyle: { backgroundColor: theme.desk },
        headerBackTitleStyle: { fontFamily: Fonts.semiBold },
        headerShadowVisible: false,
        ...(Platform.OS === 'web' ? { headerLeft: BackArrow } : null),
      }}>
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
        <Stack.Screen name="new-poll" options={{ presentation: 'modal', headerShown: true, title: 'New poll' }} />
        <Stack.Screen name="space" options={{ headerShown: true, title: 'Space' }} />
        <Stack.Screen name="memories" options={{ headerShown: true, title: 'Memory Wall' }} />
        <Stack.Screen name="photo" options={{ headerShown: true, title: 'Photo' }} />
        <Stack.Screen name="post" options={{ headerShown: true, title: 'Post' }} />
        <Stack.Screen name="group" options={{ headerShown: true, title: 'Group' }} />
        <Stack.Screen name="expense" options={{ headerShown: true, title: 'Expense' }} />
        <Stack.Screen name="money-history" options={{ headerShown: true, title: 'Money history' }} />
        <Stack.Screen name="plan" options={{ headerShown: true, title: 'Plan' }} />
      </Stack.Protected>
      <Stack.Protected redirectTo={home} guard={!!session && !!profile}>
        <Stack.Screen name="join" />
      </Stack.Protected>
      <Stack.Screen name="privacy" options={{ headerShown: true, title: 'Privacy' }} />
    </Stack>
  );
  const base = theme.dark ? DarkTheme : DefaultTheme;
  const colors = { ...base.colors, primary: theme.ink, background: theme.desk, card: theme.desk, text: theme.text, border: theme.deskDeep };
  return (
    <ThemeProvider value={{ ...base, colors }}>
      <View style={styles.fill}>
        <View style={styles.fill}>{screens}</View>
        {isDemo ? <DemoBar /> : null}
      </View>
    </ThemeProvider>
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
    if (code) savePending('invite', code).catch(() => {});
  }, [url, ready, onboarded]);

  useEffect(() => {
    if (!onboarded) return;
    takePending('invite')
      .then((code) => {
        if (code) router.push({ pathname: '/join', params: { code } });
      })
      .catch(() => {});
  }, [onboarded]);
}

/** A shared plan link can also arrive early. Open the plan once the person is in a group. */
function usePendingPlan(ready: boolean, inGroup: boolean) {
  const url = Linking.useLinkingURL();

  useEffect(() => {
    if (!ready || inGroup || !url) return;
    const id = planIdFromUrl(url);
    if (id) savePending('plan', id).catch(() => {});
  }, [url, ready, inGroup]);

  useEffect(() => {
    if (!inGroup) return;
    takePending('plan')
      .then((id) => {
        if (id) router.push({ pathname: '/plan', params: { id } });
      })
      .catch(() => {});
  }, [inGroup]);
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
  fill: { flex: 1 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
