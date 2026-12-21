'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Store, Clock, CheckCircle2, XCircle } from 'lucide-react';
import { supabase, useAuth } from '@/lib/auth';
import { categories } from '@/lib/catalog';
import { useI18n } from '@/lib/i18n';
import { useT } from '@/lib/tx';
import { useMyProfile } from '@/lib/profile';
import { openMail } from '@/lib/mailto';

type App = { id: string; store_name: string; status: 'pending' | 'approved' | 'rejected'; reason: string | null; created_at: string };

async function authed(init?: RequestInit): Promise<RequestInit> {
  const token = supabase ? (await supabase.auth.getSession()).data.session?.access_token : undefined;
  return { ...init, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) } };
}

/** Seller application form + status. */
export default function SellerApplyPage() {
  const { user, loading } = useAuth();
  const { pick } = useI18n();
  const tx = useT();
  const A = tx.apply;
  const { profile } = useMyProfile();
  const [app, setApp] = useState<App | null>(null);
  const [ready, setReady] = useState(false);
  const [again, setAgain] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [f, setF] = useState({ store_name: '', category: 'clothing', phone: '', social: '', description: '' });

  useEffect(() => {
    if (!user) { setReady(true); return; } // eslint-disable-line react-hooks/set-state-in-effect
    (async () => {
      const res = await fetch('/api/seller/apply', await authed()).catch(() => null);
      const j = res ? await res.json().catch(() => ({})) : {};
      setApp(j.application ?? null);
      setReady(true);
    })();
  }, [user]);

  useEffect(() => {
    if (profile?.phone) setF((x) => ({ ...x, phone: x.phone || profile.phone })); // eslint-disable-line react-hooks/set-state-in-effect
  }, [profile]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!f.store_name.trim() || !f.phone.trim()) return;
    setBusy(true); setErr('');
    const res = await fetch('/api/seller/apply', await authed({ method: 'POST', body: JSON.stringify(f) })).catch(() => null);
    const j = res ? await res.json().catch(() => ({})) : {};
    setBusy(false);
    if (!res?.ok) { setErr(j.error === 'pending' ? A.pending : `${A.err}${j.error ? `: ${j.error}` : ''}`); return; }
    setApp(j.application); setAgain(false);
    // also open the applicant's own email app → the application lands in info@k-bridge.app
    openMail(tx.mail.applySubject(f.store_name), [
      [A.storeName.replace(' *', ''), f.store_name], [A.category, f.category], [A.phone.replace(' *', ''), f.phone],
      [A.social, f.social], [A.email, user?.email],
    ], f.description);
  }

  if (loading || !ready) {
    return <main className="min-h-[60vh] flex items-center justify-center"><span className="w-7 h-7 border-2 border-line border-t-ink rounded-full animate-spin" /></main>;
  }

  const input = 'w-full h-11 px-3.5 rounded-xl border border-line bg-paper text-[15px] outline-none focus:border-ink';
  const isSeller = user?.role === 'seller' || user?.role === 'admin';

  const status = (() => {
    if (!user) return (
      <div className="text-center py-6">
        <Link href="/login?from=/seller/apply" className="inline-flex h-12 px-8 rounded-xl bg-ink text-ivory text-[15px] font-semibold items-center">{A.login}</Link>
      </div>
    );
    if (isSeller) return (
      <div className="text-center py-6 space-y-4">
        <p className="text-[15px]">{A.already}</p>
        <Link href="/seller/store" className="inline-flex h-12 px-8 rounded-xl bg-ink text-ivory text-[15px] font-semibold items-center">{A.goStore}</Link>
      </div>
    );
    if (app && !again) {
      const icon = app.status === 'pending' ? <Clock size={40} className="text-amber-500" /> : app.status === 'approved' ? <CheckCircle2 size={40} className="text-emerald-500" /> : <XCircle size={40} className="text-live" />;
      return (
        <div className="text-center py-6 space-y-3">
          <div className="flex justify-center">{icon}</div>
          <p className="text-[18px] font-bold">{app.status === 'pending' ? A.pending : app.status === 'approved' ? A.approved : A.rejected}</p>
          <p className="text-[13px] text-stone">«{app.store_name}» · {new Date(app.created_at).toLocaleDateString()}</p>
          {app.status === 'pending' && <p className="text-[13px] text-stone">{A.pendingSub}</p>}
          {app.status === 'pending' && <p className="text-[12px] text-mute">{tx.mail.noApp}</p>}
          {app.status === 'approved' && (
            <>
              <p className="text-[13px] text-stone">{A.approvedSub}</p>
              <button onClick={() => window.location.assign('/seller/store')} className="h-12 px-8 rounded-xl bg-ink text-ivory text-[15px] font-semibold">{A.goStore}</button>
            </>
          )}
          {app.status === 'rejected' && (
            <>
              {app.reason && <p className="text-[13px] text-stone">“{app.reason}”</p>}
              <button onClick={() => setAgain(true)} className="h-11 px-6 rounded-xl border border-line text-[14px]">{A.again}</button>
            </>
          )}
        </div>
      );
    }
    return null;
  })();

  return (
    <main className="bg-sand/40 min-h-screen pb-12">
      <div className="max-w-lg mx-auto px-4 pt-6 md:pt-12">
        <div className="bg-ink text-ivory rounded-2xl p-5 flex items-start gap-4">
          <span className="w-12 h-12 rounded-full bg-live flex items-center justify-center shrink-0"><Store size={22} /></span>
          <div>
            <h1 className="text-[20px] font-bold">{A.title}</h1>
            <p className="text-[13px] text-ivory/70 mt-1 leading-relaxed">{A.sub}</p>
          </div>
        </div>

        <section className="bg-paper rounded-2xl p-5 mt-3">
          {status ?? (
            <form onSubmit={submit} className="space-y-4">
              <div>
                <label className="block text-[12.5px] text-stone mb-1.5">{A.storeName}</label>
                <input className={input} value={f.store_name} onChange={(e) => setF({ ...f, store_name: e.target.value })} maxLength={60} required />
              </div>
              <div>
                <label className="block text-[12.5px] text-stone mb-1.5">{A.category}</label>
                <div className="flex flex-wrap gap-1.5">
                  {categories.filter((c) => c.key !== 'all').map((c) => (
                    <button type="button" key={c.key} onClick={() => setF({ ...f, category: c.key })}
                      className={`h-9 px-3.5 rounded-full text-[13px] border ${f.category === c.key ? 'bg-ink text-ivory border-ink' : 'border-line'}`}>
                      {pick(c.label)}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-[12.5px] text-stone mb-1.5">{A.phone}</label>
                <input className={input} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} inputMode="tel" required />
              </div>
              <div>
                <label className="block text-[12.5px] text-stone mb-1.5">{A.social}</label>
                <input className={input} value={f.social} onChange={(e) => setF({ ...f, social: e.target.value })} placeholder={A.socialPh} />
              </div>
              <div>
                <label className="block text-[12.5px] text-stone mb-1.5">{A.desc}</label>
                <textarea className={`${input} h-auto py-2.5 resize-none`} rows={4} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder={A.descPh} maxLength={1000} />
              </div>
              {err && <p className="text-[13px] text-live">{err}</p>}
              <button disabled={busy || !f.store_name.trim() || !f.phone.trim()} className="w-full h-12 rounded-xl bg-live text-ivory text-[15px] font-semibold disabled:opacity-50">
                {busy ? A.sending : A.send}
              </button>
            </form>
          )}
        </section>
      </div>
    </main>
  );
}
