'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { createBrowserClient } from '@supabase/ssr';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';

const isValidUrl = (u: string) => { try { return /^https?:/.test(new URL(u).protocol); } catch { return false; } };

export const supabase = isValidUrl(supabaseUrl)
  ? createBrowserClient(supabaseUrl, supabaseKey)
  : null;

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  avatar?: string;
  role: 'buyer' | 'seller' | 'admin';
};

type AuthCtx = {
  user: AuthUser | null;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
};

const Ctx = createContext<AuthCtx>({
  user: null, loading: true,
  signInWithGoogle: async () => {},
  signOut: async () => {},
});

async function fetchProfile(id: string): Promise<{ role: 'buyer' | 'seller' | 'admin'; name: string | null }> {
  if (!supabase) return { role: 'buyer', name: null };
  const { data } = await supabase.from('profiles').select('role, name').eq('id', id).maybeSingle();
  return { role: (data?.role as 'buyer' | 'seller' | 'admin') ?? 'buyer', name: (data?.name as string) || null };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const buildUser = useCallback(async (session: {
    user: { id: string; email?: string | null; user_metadata?: Record<string, string> }
  } | null): Promise<AuthUser | null> => {
    if (!session?.user) return null;
    const u = session.user;
    const { role, name } = await fetchProfile(u.id);
    return {
      id: u.id,
      email: u.email ?? '',
      // the name the user set in their profile wins over the Google name
      name: name ?? u.user_metadata?.full_name ?? u.email?.split('@')[0] ?? 'Хэрэглэгч',
      avatar: u.user_metadata?.avatar_url,
      role,
    };
  }, []);

  useEffect(() => {
    if (!supabase) { setLoading(false); return; }
    supabase.auth.getSession().then(async ({ data }) => {
      setUser(await buildUser(data.session));
      setLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_ev, session) => {
      setUser(await buildUser(session));
    });
    return () => subscription.unsubscribe();
  }, [buildUser]);

  const signInWithGoogle = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(
          new URLSearchParams(window.location.search).get('from') ?? '/account',
        )}`,
      },
    });
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    window.dispatchEvent(new Event('kb-signout'));
    setUser(null);
  }, []);

  return <Ctx.Provider value={{ user, loading, signInWithGoogle, signOut }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
