import { createClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import type { createDemoClient } from '@/lib/demo';

/**
 * Only the public anon key ships in the app. Every table is protected by
 * Row Level Security, so the anon key alone grants nothing beyond what RLS allows.
 * The service role key never leaves Edge Function / CI secrets.
 */
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

export const isSupabaseConfigured = supabaseUrl !== '' && supabaseAnonKey !== '';

/** Session tokens live in the Android Keystore (expo-secure-store) on device. */
const secureStorage = {
  getItem: (key: string) => SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  removeItem: (key: string) => SecureStore.deleteItemAsync(key),
};

const client = createClient(
  supabaseUrl || 'http://localhost:54321',
  supabaseAnonKey || 'public-anon-key-not-set',
  {
    auth: {
      // On web, supabase-js falls back to localStorage.
      storage: Platform.OS === 'web' ? undefined : secureStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: Platform.OS === 'web',
    },
  },
);

let demo: ReturnType<typeof createDemoClient> | null = null;

/** Swaps the database for the demo's made-up one, or back with null. Signing in always talks to the real one. */
export function setDemo(next: typeof demo) {
  demo = next;
}

/** The one client everything uses. During the demo, reads and writes go to the demo and never leave the device. */
export const supabase = new Proxy(client, {
  get(target, key) {
    if (demo && key in demo) return demo[key as keyof typeof demo];
    const value = Reflect.get(target, key, target);
    return typeof value === 'function' ? value.bind(target) : value;
  },
});
