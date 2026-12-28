import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Remembers what a link pointed to across sign-in: an invite code, or a shared plan's id. A
 * friend who opens the link before signing in still lands on the right screen afterwards.
 */
export type PendingKind = 'invite' | 'plan';
const KEYS: Record<PendingKind, string> = { invite: 'huddle.pendingInvite', plan: 'huddle.pendingPlan' };

export async function savePending(kind: PendingKind, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') window.localStorage.setItem(KEYS[kind], value);
    return;
  }
  await SecureStore.setItemAsync(KEYS[kind], value);
}

export async function takePending(kind: PendingKind): Promise<string | null> {
  const key = KEYS[kind];
  if (Platform.OS === 'web') {
    if (typeof window === 'undefined') return null;
    const value = window.localStorage.getItem(key);
    window.localStorage.removeItem(key);
    return value;
  }
  const value = await SecureStore.getItemAsync(key);
  if (value) await SecureStore.deleteItemAsync(key);
  return value;
}
