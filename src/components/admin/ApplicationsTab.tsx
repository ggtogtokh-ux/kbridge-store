'use client';

import { useCallback, useEffect, useState } from 'react';
import { Phone, AtSign, Mail } from 'lucide-react';
import { supabase } from '@/lib/auth';
import { useT } from '@/lib/tx';

type App = {
  id: string; email: string | null; store_name: string; category: string | null; phone: string;
  social: string | null; description: string | null; status: 'pending' | 'approved' | 'rejected'; reason: string | null; created_at: string;
};

async function authed(init?: RequestInit): Promise<RequestInit> {
  const token = supabase ? (await supabase.auth.getSession()).data.session?.access_token : undefined;
  return { ...init, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) } };
}

/** Admin: review seller applications (approve → seller role + store created). */
export default function ApplicationsTab() {
  const A = useT().apply;
  const [apps, setApps] = useState<App[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'pending' | 'all'>('pending');
  const [busy, setBusy] = useState<string | null>(null);
  const [reason, setReason] = useState<Record<string, string>>({});
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch('/api/admin/applications', await authed()).catch(() => null);
    const j = res ? await res.json().catch(() => ({})) : {};
    if (!res?.ok) setErr(j.error ?? 'error');
    setApps(j.applications ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load(); // eslint-disable-line react-hooks/set-state-in-effect
    const onNew = () => load();
    window.addEventListener('kb-new-application', onNew);
    return () => window.removeEventListener('kb-new-application', onNew);
  }, [load]);

  async function act(a: App, action: 'approve' | 'reject') {
    if (action === 'approve' && !confirm(A.confirmApprove(a.store_name))) return;
    setBusy(a.id); setErr('');
    const res = await fetch('/api/admin/applications', await authed({ method: 'POST', body: JSON.stringify({ id: a.id, action, reason: reason[a.id] }) })).catch(() => null);
    const j = res ? await res.json().catch(() => ({})) : {};
    setBusy(null);
    if (!res?.ok) { setErr(j.error ?? 'error'); return; }
    load();
  }

  const shown = filter === 'pending' ? apps.filter((a) => a.status === 'pending') : apps;
  const badge = (s: App['status']) =>
    s === 'pending' ? <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-50 text-amber-700">{A.stPending}</span>
    : s === 'approved' ? <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">{A.stApproved}</span>
    : <span className="text-[11px] px-2 py-0.5 rounded-full bg-sand text-stone">{A.stRejected}</span>;

  return (
    <div className="space-y-4">
      <div className="flex gap-1.5">
        {(['pending', 'all'] as const).map((k) => (
          <button key={k} onClick={() => setFilter(k)} className={`h-9 px-4 rounded-full text-[13px] border ${filter === k ? 'bg-ink text-ivory border-ink' : 'border-line'}`}>
            {k === 'pending' ? `${A.stPending} ${apps.filter((a) => a.status === 'pending').length}` : `${A.tab} ${apps.length}`}
          </button>
        ))}
      </div>
      {err && <p className="text-[13px] text-live bg-live/10 px-3 py-2 rounded-lg">{err}</p>}
      {loading ? (
        <div className="py-12 flex justify-center"><span className="w-6 h-6 border-2 border-line border-t-ink rounded-full animate-spin" /></div>
      ) : shown.length === 0 ? (
        <p className="py-12 text-center text-sm text-stone">{A.none}</p>
      ) : (
        <ul className="space-y-3">
          {shown.map((a) => (
            <li key={a.id} className="border border-line rounded-xl bg-paper p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[16px] font-bold">{a.store_name}</p>
                  <p className="text-[12px] text-stone">{a.category ?? '—'} · {new Date(a.created_at).toLocaleString()}</p>
                </div>
                {badge(a.status)}
              </div>
              <div className="mt-3 flex flex-wrap gap-2 text-[13px]">
                <a href={`tel:${a.phone}`} className="h-8 px-3 rounded-full bg-sand flex items-center gap-1.5"><Phone size={13} /> {a.phone}</a>
                {a.email && <a href={`mailto:${a.email}`} className="h-8 px-3 rounded-full bg-sand flex items-center gap-1.5"><Mail size={13} /> {a.email}</a>}
                {a.social && <span className="h-8 px-3 rounded-full bg-sand flex items-center gap-1.5"><AtSign size={13} /> {a.social}</span>}
              </div>
              {a.description && <p className="mt-3 text-[13.5px] text-ink/80 whitespace-pre-line">{a.description}</p>}
              {a.reason && <p className="mt-2 text-[12.5px] text-stone">“{a.reason}”</p>}
              {a.status === 'pending' && (
                <div className="mt-4 space-y-2">
                  <input
                    value={reason[a.id] ?? ''}
                    onChange={(e) => setReason({ ...reason, [a.id]: e.target.value })}
                    placeholder={A.reasonPh}
                    className="w-full h-10 px-3 rounded-lg border border-line bg-paper text-[13px] outline-none focus:border-ink"
                  />
                  <div className="flex gap-2">
                    <button disabled={busy === a.id} onClick={() => act(a, 'reject')} className="flex-1 h-10 rounded-lg border border-line text-[13.5px] disabled:opacity-50">{A.reject}</button>
                    <button disabled={busy === a.id} onClick={() => act(a, 'approve')} className="flex-1 h-10 rounded-lg bg-ink text-ivory text-[13.5px] font-semibold disabled:opacity-50">{A.approve}</button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
