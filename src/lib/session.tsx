import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { createDemoClient } from '@/lib/demo';
import { DEMO_USER } from '@/lib/demo-data';
import { isSupabaseConfigured, setDemo, supabase } from '@/lib/supabase';

export type Profile = { id: string; name: string; avatar_url: string | null; upi_id: string | null };
export type Group = { id: string; name: string; emoji: string; color: string; motto: string | null; created_by: string };
export type Role = 'owner' | 'member';

type SessionState = {
  /** False until the stored session, profile and group have been read. */
  ready: boolean;
  session: Session | null;
  profile: Profile | null;
  /** The group the app shows. Phase 1 shows one group: the most recently joined. */
  group: Group | null;
  role: Role | null;
  /** Re-read profile and group, for example after creating or joining a group. */
  refresh: () => Promise<void>;
  /** True while showing made-up data to someone without an account. */
  isDemo: boolean;
  startDemo: () => Promise<void>;
  /** Also leaves the demo. */
  signOut: () => Promise<void>;
};

const SessionContext = createContext<SessionState | null>(null);

type Loaded = { profile: Profile | null; group: Group | null; role: Role | null };

async function loadUserData(userId: string): Promise<Loaded> {
  const [profileResult, membershipResult] = await Promise.all([
    supabase.from('profiles').select('id, name, avatar_url, upi_id').eq('id', userId).maybeSingle(),
    supabase
      .from('memberships')
      .select('role, joined_at, groups (id, name, emoji, color, motto, created_by)')
      .eq('user_id', userId)
      .is('left_at', null)
      .order('joined_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  if (profileResult.error) throw profileResult.error;
  if (membershipResult.error) throw membershipResult.error;

  const membership = membershipResult.data as { role: Role; groups: Group | Group[] | null } | null;
  const group = Array.isArray(membership?.groups) ? membership.groups[0] : membership?.groups;
  return {
    profile: (profileResult.data as Profile | null) ?? null,
    group: group ?? null,
    role: membership?.role ?? null,
  };
}

const NOBODY: Loaded = { profile: null, group: null, role: null };
/** Only the parts of a session the screens read. It has no token, so it can't reach the server. */
const DEMO_SESSION = { user: { id: DEMO_USER, email: 'guest@example.com' } } as Session;

export function SessionProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(!isSupabaseConfigured);
  const [session, setSession] = useState<Session | null>(null);
  const [data, setData] = useState<Loaded>(NOBODY);

  const userId = session?.user.id ?? null;

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    supabase.auth.getSession().then(({ data: { session: stored } }) => {
      if (active) setSession(stored);
      if (active && !stored) setReady(true);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((event, next) => {
      // Only repeats what getSession says, and can arrive after a demo link has started the demo.
      if (event === 'INITIAL_SESSION' && !next) return;
      // Really signing in, for example from a link in another tab, ends the demo.
      setDemo(null);
      setSession(next);
      if (!next) {
        setData(NOBODY);
        setReady(true);
      }
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const refresh = useCallback(async () => {
    if (!userId) return;
    try {
      setData(await loadUserData(userId));
    } catch (error) {
      console.warn('Could not load profile and group', error);
    } finally {
      setReady(true);
    }
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    loadUserData(userId)
      .then((loaded) => active && setData(loaded))
      .catch((error) => console.warn('Could not load profile and group', error))
      .finally(() => active && setReady(true));
    return () => {
      active = false;
    };
  }, [userId]);

  const startDemo = useCallback(async () => {
    setDemo(createDemoClient());
    // Loaded before the session is set, so the name and group screens don't flash past.
    setData(await loadUserData(DEMO_USER));
    setSession(DEMO_SESSION);
  }, []);

  const signOut = useCallback(async () => {
    if (session !== DEMO_SESSION) {
      await supabase.auth.signOut();
      return;
    }
    setDemo(null);
    setSession(null);
    setData(NOBODY);
  }, [session]);

  const value = useMemo(
    () => ({ ready, session, ...data, refresh, isDemo: session === DEMO_SESSION, startDemo, signOut }),
    [ready, session, data, refresh, startDemo, signOut],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionState {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession must be used inside SessionProvider');
  return value;
}
