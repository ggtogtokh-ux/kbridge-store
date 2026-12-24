'use client';

import { useEffect } from 'react';
import { useAuth } from '@/lib/auth';
import { forgetWishlist, syncWishlist } from '@/lib/wishlist';
import { captureInstallPrompt, syncPush } from '@/lib/push';

let captured = false;

/** Registers the service worker, keeps the install prompt, re-syncs this device's push subscription on login. */
export default function PwaSetup() {
  const { user } = useAuth();

  useEffect(() => {
    if (!captured) { captured = true; captureInstallPrompt(); }
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch((e) => console.warn('[sw]', e));
    window.addEventListener('kb-signout', forgetWishlist);
    return () => window.removeEventListener('kb-signout', forgetWishlist);
  }, []);

  const uid = user?.id;
  useEffect(() => { if (uid) { syncPush().catch(() => {}); syncWishlist(uid).catch(() => {}); } }, [uid]);

  return null;
}
