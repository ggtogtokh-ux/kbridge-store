'use client';

import { useMemo } from 'react';
import { qrMatrix } from '@/lib/qr';

export default function Qr({ text, className = 'w-56 h-56' }: { text: string; className?: string }) {
  const path = useMemo(() => {
    const m = qrMatrix(text);
    return m && { n: m.length, d: m.map((r, y) => r.map((b, x) => (b ? `M${x} ${y}h1v1h-1z` : '')).join('')).join('') };
  }, [text]);
  if (!path) return null;
  return <svg viewBox={`-4 -4 ${path.n + 8} ${path.n + 8}`} className={`${className} bg-white rounded-xl shrink-0`} shapeRendering="crispEdges" role="img" aria-label="QR"><path d={path.d} fill="#000" /></svg>;
}
