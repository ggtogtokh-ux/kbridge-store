'use client';

import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { useT } from '@/lib/tx';

export default function OfflineBar() {
  const E = useT().ease;
  const [off, setOff] = useState(false);
  useEffect(() => {
    const f = () => setOff(!navigator.onLine);
    f();
    window.addEventListener('online', f); window.addEventListener('offline', f);
    return () => { window.removeEventListener('online', f); window.removeEventListener('offline', f); };
  }, []);
  if (!off) return null;
  return <p role="status" className="fixed inset-x-3 top-[max(env(safe-area-inset-top),12px)] z-[130] rounded-xl bg-ink text-ivory px-4 py-3 text-[13.5px] flex items-center gap-2 shadow-xl"><WifiOff size={16} className="shrink-0" /> {E.offline}</p>;
}
