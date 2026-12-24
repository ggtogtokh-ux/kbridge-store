'use client';

import { useCallback, useEffect, useState } from 'react';
import { Trash2, Upload } from 'lucide-react';
import { useT } from '@/lib/tx';
import { recStore, type RecMeta } from '@/lib/recStore';
import { uploadRecording } from '@/lib/uploadRecording';

const mb = (b: number) => `${(b / 1048576).toFixed(0)} MB`;

/** Recordings left on this device because the tab was closed or the upload failed. */
export default function PendingRecordings({ onSaved }: { onSaved: () => void }) {
  const R = useT().rec;
  const [list, setList] = useState<RecMeta[]>([]);
  const [busy, setBusy] = useState<{ id: string; pct: number } | null>(null);
  const [err, setErr] = useState('');
  // still growing = being recorded in another tab right now
  const load = useCallback(() => recStore.list().then((l) => setList(l.filter((m) => Date.now() - m.touched > 30_000))).catch(() => setList([])), []);
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!busy) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [busy]);

  if (!list.length) return null;
  const save = async (m: RecMeta) => {
    setErr(''); setBusy({ id: m.id, pct: 0 });
    try {
      const blob = await recStore.blob(m);
      if (!blob) throw new Error('empty');
      await uploadRecording(m.id, blob, m.title, (pct) => setBusy({ id: m.id, pct }));
      await recStore.remove(m.id);
      onSaved();
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
    setBusy(null); load();
  };
  return (
    <div className="mb-8 rounded-xl border border-gold/50 bg-gold/10 p-4">
      <p className="text-[14.5px] font-semibold">{R.leftTitle}</p>
      <p className="text-[12.5px] text-stone mt-0.5">{R.leftSub}</p>
      <ul className="mt-3 space-y-2">
        {list.map((m) => (
          <li key={m.id} className="flex items-center gap-3">
            <span className="flex-1 min-w-0 text-[13.5px] truncate">{m.title || 'Live'} <span className="text-stone">· {new Date(m.touched).toLocaleString()} · {mb(m.bytes)}</span></span>
            <button disabled={!!busy} onClick={() => save(m)} className="h-9 px-4 rounded-full bg-ink text-ivory text-[12.5px] font-semibold flex items-center gap-1.5 disabled:opacity-60">
              <Upload size={14} /> {busy?.id === m.id ? `${busy.pct}%` : R.leftSave}
            </button>
            <button disabled={!!busy} onClick={async () => { if (confirm(R.leftDelete)) { await recStore.remove(m.id); load(); } }} aria-label={R.leftDelete} className="p-2 text-stone disabled:opacity-40"><Trash2 size={16} /></button>
          </li>
        ))}
      </ul>
      {err && <p className="text-[12.5px] text-live mt-2">{err}</p>}
    </div>
  );
}
