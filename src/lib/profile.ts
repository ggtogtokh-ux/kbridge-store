'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase, useAuth } from '@/lib/auth';

export type MyProfile = { name: string; phone: string; address: string };

const cache = new Map<string, MyProfile>();
const listeners = new Set<() => void>();

/** The signed-in user's saved name / phone / delivery address (used to prefill checkout). */
export function useMyProfile() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<MyProfile | null>(user ? cache.get(user.id) ?? null : null);

  const load = useCallback(async () => {
    if (!user || !supabase) { setProfile(null); return; }
    const { data } = await supabase.from('profiles').select('name, phone, address').eq('id', user.id).maybeSingle();
    const p: MyProfile = {
      name: (data?.name as string) || user.name || '',
      phone: (data?.phone as string) || '',
      address: (data?.address as string) || '',
    };
    cache.set(user.id, p);
    setProfile(p);
  }, [user]);

  useEffect(() => {
    load(); // eslint-disable-line react-hooks/set-state-in-effect
    listeners.add(load);
    return () => { listeners.delete(load); };
  }, [load]);

  return { profile, reload: load };
}

/** Save (part of) the profile. Only name/phone/address — role is protected in the DB. */
export async function saveMyProfile(userId: string, patch: Partial<MyProfile>): Promise<string | null> {
  if (!supabase) return 'no supabase';
  const clean: Record<string, string | null> = {};
  if (patch.name !== undefined) clean.name = patch.name.trim() || null;
  if (patch.phone !== undefined) clean.phone = patch.phone.replace(/[^\d+]/g, '') || null;
  if (patch.address !== undefined) clean.address = patch.address.trim() || null;
  const { error } = await supabase.from('profiles').update({ ...clean, updated_at: new Date().toISOString() }).eq('id', userId);
  if (error) return error.message;
  const prev = cache.get(userId) ?? { name: '', phone: '', address: '' };
  cache.set(userId, {
    name: clean.name ?? (patch.name !== undefined ? '' : prev.name),
    phone: clean.phone ?? (patch.phone !== undefined ? '' : prev.phone),
    address: clean.address ?? (patch.address !== undefined ? '' : prev.address),
  });
  listeners.forEach((fn) => fn());
  return null;
}

/** After a successful order: remember phone/address the buyer typed (only fills what changed). */
export async function rememberCheckout(userId: string, current: MyProfile | null, form: { name: string; phone: string; address: string }) {
  const patch: Partial<MyProfile> = {};
  if (form.phone && form.phone !== current?.phone) patch.phone = form.phone;
  if (form.address && form.address !== current?.address) patch.address = form.address;
  if (form.name && !current?.name) patch.name = form.name;
  if (Object.keys(patch).length) await saveMyProfile(userId, patch);
}
