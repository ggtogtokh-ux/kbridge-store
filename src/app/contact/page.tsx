'use client';

import { useState } from 'react';
import { MessageSquare, Mail, Phone } from 'lucide-react';
import { useT } from '@/lib/tx';
import { openMail } from '@/lib/mailto';
import { InstagramIcon, FacebookIcon, FACEBOOK_URL, INSTAGRAM_URL } from '@/components/ui/SocialIcons';

export default function ContactPage() {
  const x = useT();
  const C = x.contact;
  const [form, setForm] = useState({ name: '', email: '', phone: '', message: '', website: '' });
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name || !form.message || !(form.email || form.phone)) return;
    setState('sending');
    const res = await fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) }).catch(() => null);
    if (!res?.ok) { setState('error'); return; }
    setState('done');
    setForm({ name: '', email: '', phone: '', message: '', website: '' });
  }

  const inputCls = 'w-full border border-line focus:border-ink outline-none px-4 h-11 text-sm bg-transparent transition-colors';

  return (
    <div className="container-lux pt-14 md:pt-20 pb-32">
      <span className="eyebrow">KBridge.Store</span>
      <h1 className="display text-[52px] md:text-[80px] mt-3 mb-16">{C.title}</h1>

      <div className="grid lg:grid-cols-[1fr_420px] gap-16">

        <form onSubmit={handleSubmit} className="space-y-5">
          {state === 'done' ? (
            <div className="border border-line py-14 text-center">
              <p className="display text-2xl mb-2">{C.sentTitle}</p>
              <p className="text-sm text-stone">{C.sentSub}</p>
              <button onClick={() => setState('idle')} className="btn btn-line mt-6 h-10 px-6 text-xs">{C.again}</button>
            </div>
          ) : (
            <>
              <div className="grid sm:grid-cols-2 gap-5">
                <div>
                  <label className="eyebrow block mb-2">{C.name}</label>
                  <input required value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder={C.namePh} className={inputCls} />
                </div>
                <div>
                  <label className="eyebrow block mb-2">{C.email}</label>
                  <input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="ta@example.com" className={inputCls} />
                </div>
              </div>
              <div>
                <label className="eyebrow block mb-2">{C.phone}</label>
                <input type="tel" value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} className={inputCls} />
                <p className="text-xs text-stone mt-1.5">{x.inbox.contactHint}</p>
              </div>
              <input tabIndex={-1} aria-hidden="true" autoComplete="off" value={form.website} onChange={e => setForm(f => ({ ...f, website: e.target.value }))} className="hidden" />
              <div>
                <label className="eyebrow block mb-2">{C.msg}</label>
                <textarea
                  required
                  rows={6}
                  value={form.message}
                  onChange={e => setForm(f => ({ ...f, message: e.target.value }))}
                  placeholder={C.msgPh}
                  className="w-full border border-line focus:border-ink outline-none px-4 py-3 text-sm bg-transparent resize-none transition-colors"
                />
              </div>
              {state === 'error' && (
                <p className="text-xs text-live">{C.err} <button type="button" className="underline" onClick={() => openMail(x.mail.contactSubject(form.name), [[C.name.replace(' *', ''), form.name], [C.email, form.email], [C.phone, form.phone]], form.message)}>{x.inbox.byMail}</button></p>
              )}
              <button
                type="submit"
                disabled={state === 'sending' || !form.name || !form.message || !(form.email || form.phone)}
                className="btn btn-ink h-12 px-8 flex items-center gap-2 disabled:opacity-50"
              >
                {state === 'sending'
                  ? <span className="w-4 h-4 border-2 border-ivory/30 border-t-ivory rounded-full animate-spin" />
                  : x.common.send
                }
              </button>
            </>
          )}
        </form>

        <aside className="space-y-8 lg:pt-2">
          <div>
            <h2 className="display text-xl mb-5">{C.direct}</h2>
            <div className="space-y-4">
              <a href="mailto:info@k-bridge.app" className="flex items-center gap-4 group">
                <div className="w-11 h-11 bg-sand flex items-center justify-center shrink-0 group-hover:bg-ink transition-colors">
                  <Mail size={18} className="group-hover:text-ivory transition-colors" />
                </div>
                <div>
                  <p className="text-sm font-medium">{C.email.replace(' *', '')}</p>
                  <p className="text-xs text-stone">info@k-bridge.app</p>
                </div>
              </a>
              <a href="https://wa.me/97699001234" target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-4 group">
                <div className="w-11 h-11 bg-sand flex items-center justify-center shrink-0 group-hover:bg-ink transition-colors">
                  <MessageSquare size={18} className="group-hover:text-ivory transition-colors" />
                </div>
                <div>
                  <p className="text-sm font-medium">WhatsApp</p>
                  <p className="text-xs text-stone">+976 9900-1234</p>
                </div>
              </a>
              <a href="tel:+97699001234"
                className="flex items-center gap-4 group">
                <div className="w-11 h-11 bg-sand flex items-center justify-center shrink-0 group-hover:bg-ink transition-colors">
                  <Phone size={18} className="group-hover:text-ivory transition-colors" />
                </div>
                <div>
                  <p className="text-sm font-medium">{C.phone}</p>
                  <p className="text-xs text-stone">+976 9900-1234</p>
                </div>
              </a>
              <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="flex items-center gap-4 group">
                <div className="w-11 h-11 bg-sand flex items-center justify-center shrink-0 text-[#E1306C] group-hover:bg-ink transition-colors">
                  <InstagramIcon size={18} />
                </div>
                <div>
                  <p className="text-sm font-medium">Instagram</p>
                  <p className="text-xs text-stone">@kbridge.store</p>
                </div>
              </a>
              <a href={FACEBOOK_URL} target="_blank" rel="noopener noreferrer" className="flex items-center gap-4 group">
                <div className="w-11 h-11 bg-sand flex items-center justify-center shrink-0 text-[#1877F2] group-hover:bg-ink transition-colors">
                  <FacebookIcon size={20} />
                </div>
                <div>
                  <p className="text-sm font-medium">Facebook</p>
                  <p className="text-xs text-stone">KBridge</p>
                </div>
              </a>
            </div>
          </div>

          <div className="border-t border-line pt-8">
            <h2 className="display text-xl mb-4">{C.hours}</h2>
            <div className="space-y-2 text-sm text-stone">
              {C.week.map(([d, t]) => (
                <div key={d} className="flex justify-between">
                  <span>{d}</span><span className="text-ink">{t}</span>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
