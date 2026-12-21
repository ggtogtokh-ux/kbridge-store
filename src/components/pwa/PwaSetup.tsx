'use client';

import { useEffect } from 'react';
import { useAuth } from '@/lib/auth';
import { captureInstallPrompt, syncPush } from '@/lib/push';

let captured = false;

/** Registers the service worker, keeps the install prompt, re-syncs this device's push subscription on login. */
export default function PwaSetup() {
  const { user } = useAuth();

  useEffect(() => {
    if (!captured) { captured = true; captureInstallPrompt(); }
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch((e) => console.warn('[sw]', e));
  }, []);

  useEffect(() => { if (user) syncPush().catch(() => {}); }, [user]);

  return null;
}
