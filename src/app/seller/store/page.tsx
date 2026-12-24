'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Camera, ChevronLeft, ExternalLink, Phone, AtSign, Globe, MapPin, Truck, ImagePlus } from 'lucide-react';
import { useAuth, supabase } from '@/lib/auth';
import { fetchMyStore, type Store } from '@/lib/db';
import { uploadImage } from '@/lib/upload';
import { categories } from '@/lib/catalog';
import { useI18n } from '@/lib/i18n';
import { useT } from '@/lib/tx';
import { letterAvatar } from '@/lib/liveSessions';

type Form = {
  name: string; name_ko: string; category: string;
  description: string; description_ko: string; description_en: string;
  phone: string; instagram: string; facebook: string; address: string; shipping_note: string; shipping_fee: string; free_over: string;
  logo_url: string; cover_url: string; is_active: boolean;
};

const EMPTY: Form = {
  name: '', name_ko: '', category: 'clothing', description: '', description_ko: '', description_en: '',
  phone: '', instagram: '', facebook: '', address: '', shipping_note: '', shipping_fee: '', free_over: '', logo_url: '', cover_url: '', is_active: true,
};

const toForm = (s: Store): Form => ({
  name: s.name ?? '', name_ko: s.name_ko ?? '', category: s.category ?? 'clothing',
  description: s.description ?? '', description_ko: s.description_ko ?? '', description_en: s.description_en ?? '',
  phone: s.phone ?? '', instagram: s.instagram ?? '', facebook: s.facebook ?? '', address: s.address ?? '',
  shipping_note: s.shipping_note ?? '', shipping_fee: s.shipping_fee ? String(s.shipping_fee) : '', free_over: s.free_over ? String(s.free_over) : '', logo_url: s.logo_url ?? s.avatar_url ?? '', cover_url: s.cover_url ?? '',
  is_active: s.is_active ?? true,
});

/** Seller-only: edit OWN store profile (logo, cover, about, contacts). Not admin powers. */
export default function StoreSettingsPage() {
  const { user, loading } = useAuth();
  const { pick } = useI18n();
  const x = useT();
  const T = x.store;
  const router = useRouter();
  const [store, setStore] = useState<Store | null>(null);
  const [form, setForm] = useState<Form>(EMPTY);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState<'logo' | 'cover' | 'save' | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const logoRef = useRef<HTMLInputElement>(null);
  const coverRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!loading && !user) router.replace('/login?from=/seller/store');
  }, [loading, user, router]);

  useEffect(() => {
    if (!user) return;
    fetchMyStore(user.id).then((s) => {
      setStore(s);
      if (s) setForm(toForm(s));
      setReady(true);
    });
  }, [user]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));

  async function onPick(kind: 'logo' | 'cover', file?: File) {
    if (!file) return;
    setBusy(kind); setMsg(null);
    const url = await uploadImage(file, `stores/${kind}`);
    setBusy(null);
    if (!url) { setMsg({ ok: false, text: T.uploadFail }); return; }
    set(kind === 'logo' ? 'logo_url' : 'cover_url', url);
  }

  async function save() {
    if (!supabase || !user || !form.name.trim()) return;
    setBusy('save'); setMsg(null);
    const payload: Record<string, unknown> = {
      name: form.name.trim(),
      name_ko: form.name_ko.trim() || null,
      category: form.category,
      description: form.description.trim() || null,
      description_ko: form.description_ko.trim() || null,
      description_en: form.description_en.trim() || null,
      phone: form.phone.trim() || null,
      instagram: form.instagram.trim().replace(/^@/, '') || null,
      facebook: form.facebook.trim() || null,
      address: form.address.trim() || null,
      shipping_note: form.shipping_note.trim() || null,
      shipping_fee: Number(form.shipping_fee) || 0,
      free_over: Number(form.free_over) || null,
      logo_url: form.logo_url || null,
      avatar_url: form.logo_url || null, // keep legacy column in sync
      cover_url: form.cover_url || null,
      is_active: form.is_active,
    };
    const q = store
      ? supabase.from('stores').update(payload).eq('id', store.id).eq('owner_id', user.id).select().single()
      : supabase.from('stores').insert({ ...payload, owner_id: user.id }).select().single();
    const { data, error } = await q;
    setBusy(null);
    if (error) {
      console.error('[store settings]', error.message);
      setMsg({ ok: false, text: `${T.saveFail}: ${error.message}` });
      return;
    }
    setStore(data as Store);
    setMsg({ ok: true, text: T.saved });
    setTimeout(() => setMsg(null), 2500);
  }

  if (loading || !user || !ready) {
    return <main className="min-h-[70vh] flex items-center justify-center"><div className="w-8 h-8 border-2 border-line border-t-ink rounded-full animate-spin" /></main>;
  }
  if (user.role !== 'seller' && user.role !== 'admin') {
    return <main className="min-h-[60vh] flex items-center justify-center px-6 text-center text-stone text-sm">{T.noAccess}</main>;
  }

  const input = 'w-full h-11 px-3.5 rounded-xl border border-line bg-paper text-[14.5px] outline-none focus:border-ink transition-colors';
  const area = 'w-full px-3.5 py-3 rounded-xl border border-line bg-paper text-[14.5px] outline-none focus:border-ink transition-colors resize-none';
  const label = 'block text-[12.5px] text-stone mb-1.5';
  const logo = form.logo_url || letterAvatar(form.name || 'S');

  return (
    <main className="bg-sand/40 min-h-screen pb-28">
      <div className="max-w-2xl mx-auto px-4 pt-4 md:pt-10">
        <div className="flex items-center gap-2 mb-4">
          <Link href="/dashboard" className="w-9 h-9 -ml-2 flex items-center justify-center" aria-label={T.back}><ChevronLeft size={22} /></Link>
          <div className="flex-1 min-w-0">
            <h1 className="text-[20px] font-bold">{store ? T.settings : T.create}</h1>
            <p className="text-[12.5px] text-stone truncate">{store ? T.settingsSub : T.createSub}</p>
          </div>
          {store && (
            <Link href={`/stores/${store.id}`} className="shrink-0 h-9 px-3 rounded-full border border-line bg-paper text-[12.5px] flex items-center gap-1">
              {T.viewPublic} <ExternalLink size={13} />
            </Link>
          )}
        </div>

        {/* cover + logo (also acts as live preview) */}
        <section className="bg-paper rounded-2xl overflow-hidden">
          <button
            type="button"
            onClick={() => coverRef.current?.click()}
            className="relative block w-full aspect-[16/7] bg-gradient-to-br from-ink to-stone group"
          >
            {form.cover_url && <img src={form.cover_url} alt="" className="absolute inset-0 w-full h-full object-cover" />}
            <span className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors" />
            <span className="absolute right-3 bottom-3 h-8 px-3 rounded-full bg-black/55 text-ivory text-[12px] flex items-center gap-1.5 backdrop-blur">
              {busy === 'cover' ? T.uploading : <><ImagePlus size={14} /> {form.cover_url ? T.change : T.cover}</>}
            </span>
          </button>
          <input ref={coverRef} type="file" accept="image/*" hidden onChange={(e) => { onPick('cover', e.target.files?.[0]); e.target.value = ''; }} />

          <div className="px-5 pb-5 flex items-start gap-4">
            <button type="button" onClick={() => logoRef.current?.click()} className="relative shrink-0 -mt-10">
              <img src={logo} alt="" className="w-20 h-20 rounded-full object-cover ring-4 ring-paper bg-sand" />
              <span className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-ink text-ivory flex items-center justify-center ring-2 ring-paper">
                {busy === 'logo' ? <span className="w-3 h-3 border-2 border-ivory/30 border-t-ivory rounded-full animate-spin" /> : <Camera size={14} />}
              </span>
            </button>
            <input ref={logoRef} type="file" accept="image/*" hidden onChange={(e) => { onPick('logo', e.target.files?.[0]); e.target.value = ''; }} />
            <div className="min-w-0 pt-2">
              <p className="text-[18px] font-bold truncate">{form.name || T.name.replace(' *', '')}</p>
              <p className="text-[12.5px] text-stone">{pick(categories.find((c) => c.key === form.category)?.label ?? form.category)}</p>
            </div>
          </div>
        </section>

        {/* basics */}
        <section className="bg-paper rounded-2xl p-5 mt-3 space-y-4">
          <h2 className="text-[15px] font-bold">{T.basic}</h2>
          <div>
            <label className={label}>{T.name}</label>
            <input className={input} value={form.name} onChange={(e) => set('name', e.target.value)} maxLength={60} />
          </div>
          <div>
            <label className={label}>{T.nameKo}</label>
            <input className={input} value={form.name_ko} onChange={(e) => set('name_ko', e.target.value)} maxLength={60} />
          </div>
          <div>
            <label className={label}>{T.category}</label>
            <div className="flex flex-wrap gap-1.5">
              {categories.filter((c) => c.key !== 'all').map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => set('category', c.key)}
                  className={`h-9 px-3.5 rounded-full text-[13px] border transition-colors ${form.category === c.key ? 'bg-ink text-ivory border-ink' : 'border-line'}`}
                >
                  {pick(c.label)}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className={label}>{T.desc}</label>
            <textarea className={area} rows={3} value={form.description} onChange={(e) => set('description', e.target.value)} maxLength={500} />
          </div>
          <div>
            <label className={label}>{T.descKo}</label>
            <textarea className={area} rows={2} value={form.description_ko} onChange={(e) => set('description_ko', e.target.value)} maxLength={500} />
          </div>
          <div>
            <label className={label}>{T.descEn}</label>
            <textarea className={area} rows={2} value={form.description_en} onChange={(e) => set('description_en', e.target.value)} maxLength={500} />
          </div>
        </section>

        {/* contact */}
        <section className="bg-paper rounded-2xl p-5 mt-3 space-y-4">
          <h2 className="text-[15px] font-bold">{T.contact}</h2>
          {([
            ['phone', T.phone, Phone, 'tel', '+976 9911 2233'],
            ['instagram', T.instagram, AtSign, 'text', '@kbridge.store'],
            ['facebook', T.facebook, Globe, 'url', 'https://facebook.com/...'],
            ['address', T.address, MapPin, 'text', ''],
          ] as const).map(([k, l, Icon, type, ph]) => (
            <div key={k}>
              <label className={label}>{l}</label>
              <div className="relative">
                <Icon size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone" />
                <input type={type} className={`${input} pl-10`} placeholder={ph} value={form[k]} onChange={(e) => set(k, e.target.value)} />
              </div>
            </div>
          ))}
          <div>
            <div className="grid grid-cols-2 gap-3 items-end">
              {([['shipping_fee', x.order.feeLabel, '0'], ['free_over', x.order.freeOver, '100000']] as const).map(([k, l, ph]) => (
                <label key={k} className="block"><span className={label}>{l}</span>
                  <input inputMode="numeric" className={input} placeholder={ph} value={form[k]} onChange={(e) => set(k, e.target.value.replace(/\D/g, '').slice(0, 8))} />
                </label>
              ))}
            </div>
            <p className="text-[12px] text-stone mt-1.5">{x.order.feeHint}</p>
          </div>
          <div>
            <label className={label}>{T.shipping}</label>
            <div className="relative">
              <Truck size={16} className="absolute left-3.5 top-3.5 text-stone" />
              <textarea className={`${area} pl-10`} rows={2} placeholder={T.shippingPh} value={form.shipping_note} onChange={(e) => set('shipping_note', e.target.value)} maxLength={200} />
            </div>
          </div>
          <label className="flex items-center justify-between gap-3 pt-1 cursor-pointer">
            <span className="text-[14px]">{T.visible}</span>
            <input type="checkbox" checked={form.is_active} onChange={(e) => set('is_active', e.target.checked)} className="w-5 h-5 accent-[var(--color-live,#c0392b)]" />
          </label>
        </section>
      </div>

      {/* sticky save bar (sits above the mobile tab bar) */}
      <div className="fixed inset-x-0 bottom-[calc(58px+env(safe-area-inset-bottom))] lg:bottom-0 z-30 bg-paper/95 backdrop-blur border-t border-line">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center gap-3">
          {msg && <p className={`flex-1 text-[13px] ${msg.ok ? 'text-emerald-700' : 'text-live'}`}>{msg.text}</p>}
          {!msg && <span className="flex-1" />}
          <button
            onClick={save}
            disabled={!form.name.trim() || busy !== null}
            className="h-11 px-8 rounded-xl bg-ink text-ivory text-[14px] font-semibold disabled:opacity-40"
          >
            {busy === 'save' ? T.saving : T.save}
          </button>
        </div>
      </div>
    </main>
  );
}
