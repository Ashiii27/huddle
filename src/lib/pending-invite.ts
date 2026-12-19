import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Remembers an invite code across sign-in, so a friend who opens an invite link before
 * having an account lands back on the join screen once they're signed in.
 */
const KEY = 'huddle.pendingInvite';

export async function savePendingInvite(code: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') window.localStorage.setItem(KEY, code);
    return;
  }
  await SecureStore.setItemAsync(KEY, code);
}

export async function takePendingInvite(): Promise<string | null> {
  if (Platform.OS === 'web') {
    if (typeof window === 'undefined') return null;
    const code = window.localStorage.getItem(KEY);
    window.localStorage.removeItem(KEY);
    return code;
  }
  const code = await SecureStore.getItemAsync(KEY);
  if (code) await SecureStore.deleteItemAsync(KEY);
  return code;
}
