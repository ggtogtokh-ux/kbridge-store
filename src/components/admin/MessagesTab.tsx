'use client';

import { useCallback, useEffect, useState } from 'react';
import { Mail, Phone, Check, Undo2 } from 'lucide-react';
import { supabase } from '@/lib/auth';
import { useT } from '@/lib/tx';

type Row = { id: string; name: string; email: string | null; phone: string | null; message: string; created_at: string; done_at: string | null };

/** Admin: messages from the contact form. */
export default function MessagesTab() {
  const I = useT().inbox;
  const [rows, setRows] = useState<Row[] | null>(null);
  const [all, setAll] = useState(false);
  const [err, setErr] = useState('');
  const load = useCallback(async () => {
    if (!supabase) return;
    const { data, error } = await supabase.from('contact_messages').select('*').order('created_at', { ascending: false }).limit(300);
    if (error) setErr(error.message);
    setRows((data ?? []) as Row[]);
  }, []);
  useEffect(() => { load(); }, [load]); // eslint-disable-line react-hooks/set-state-in-effect
  const mark = async (r: Row) => {
    if (!supabase) return;
    const { error } = await supabase.from('contact_messages').update({ done_at: r.done_at ? null : new Date().toISOString() }).eq('id', r.id);
    if (error) setErr(error.message); else load();
  };
  if (!rows) return <div className="py-12 flex justify-center"><span className="w-6 h-6 border-2 border-line border-t-ink rounded-full animate-spin" /></div>;
  const open = rows.filter((r) => !r.done_at), shown = all ? rows : open;
  const pill = 'h-9 px-3 rounded-full bg-sand flex items-center gap-1.5 text-[13px]';
  return (
    <div className="space-y-4">
      <div className="flex gap-1.5">
        {[false, true].map((v) => <button key={String(v)} onClick={() => setAll(v)} className={`h-9 px-4 rounded-full text-[13px] border ${all === v ? 'bg-ink text-ivory border-ink' : 'border-line'}`}>{v ? `${I.all} ${rows.length}` : `${I.open} ${open.length}`}</button>)}
      </div>
      {err && <p className="text-[13px] text-live">{err}</p>}
      {!shown.length ? <p className="py-12 text-center text-sm text-stone">{I.none}</p> : (
        <ul className="space-y-3">
          {shown.map((r) => (
            <li key={r.id} className={`border border-line rounded-xl bg-paper p-4 ${r.done_at ? 'opacity-60' : ''}`}>
              <p className="text-[15px] font-bold">{r.name} <span className="font-normal text-[12px] text-stone">· {new Date(r.created_at).toLocaleString('sv-SE').slice(0, 16)}</span></p>
              <p className="mt-2 text-[14px] whitespace-pre-line break-words">{r.message}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {r.phone && <a href={`tel:${r.phone}`} className={pill}><Phone size={13} /> {r.phone}</a>}
                {r.email && <a href={`mailto:${r.email}?subject=${encodeURIComponent('KBridge.Store')}`} className={pill}><Mail size={13} /> {r.email}</a>}
                <button onClick={() => mark(r)} className={`${pill} ml-auto`}>{r.done_at ? <><Undo2 size={13} /> {I.reopen}</> : <><Check size={13} /> {I.done}</>}</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
