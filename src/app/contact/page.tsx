'use client';

import { useState } from 'react';
import { supabase } from '@/lib/auth';
import { MessageSquare, Phone } from 'lucide-react';

export default function ContactPage() {
  const [form, setForm] = useState({ name: '', email: '', message: '' });
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name || !form.message) return;
    setState('sending');
    if (supabase) {
      const { error } = await supabase.from('contact_messages').insert({
        name: form.name,
        email: form.email || null,
        message: form.message,
      });
      if (error) { setState('error'); return; }
    }
    setState('done');
    setForm({ name: '', email: '', message: '' });
  }

  const inputCls = 'w-full border border-line focus:border-ink outline-none px-4 h-11 text-sm bg-transparent transition-colors';

  return (
    <div className="container-lux pt-14 md:pt-20 pb-32">
      <span className="eyebrow">KBridge.Store</span>
      <h1 className="display text-[52px] md:text-[80px] mt-3 mb-16">Холбоо барих</h1>

      <div className="grid lg:grid-cols-[1fr_420px] gap-16">

        <form onSubmit={handleSubmit} className="space-y-5">
          {state === 'done' ? (
            <div className="border border-line py-14 text-center">
              <p className="display text-2xl mb-2">Мессеж илгээгдлээ</p>
              <p className="text-sm text-stone">Удахгүй холбогдох болно. Баярлалаа.</p>
              <button onClick={() => setState('idle')} className="btn btn-line mt-6 h-10 px-6 text-xs">Дахин илгээх</button>
            </div>
          ) : (
            <>
              <div className="grid sm:grid-cols-2 gap-5">
                <div>
                  <label className="eyebrow block mb-2">Нэр *</label>
                  <input required value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Овог Нэр" className={inputCls} />
                </div>
                <div>
                  <label className="eyebrow block mb-2">И-мэйл</label>
                  <input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="ta@example.com" className={inputCls} />
                </div>
              </div>
              <div>
                <label className="eyebrow block mb-2">Мессеж *</label>
                <textarea
                  required
                  rows={6}
                  value={form.message}
                  onChange={e => setForm(f => ({ ...f, message: e.target.value }))}
                  placeholder="Захиалга, бараа, хүргэлт, буцаалт — юуны талаар ч бичиж болно..."
                  className="w-full border border-line focus:border-ink outline-none px-4 py-3 text-sm bg-transparent resize-none transition-colors"
                />
              </div>
              {state === 'error' && (
                <p className="text-xs text-live">Алдаа гарлаа. Доорх холбоосуудаар шууд холбоо барина уу.</p>
              )}
              <button
                type="submit"
                disabled={state === 'sending' || !form.name || !form.message}
                className="btn btn-ink h-12 px-8 flex items-center gap-2 disabled:opacity-50"
              >
                {state === 'sending'
                  ? <span className="w-4 h-4 border-2 border-ivory/30 border-t-ivory rounded-full animate-spin" />
                  : 'Илгээх'
                }
              </button>
            </>
          )}
        </form>

        <aside className="space-y-8 lg:pt-2">
          <div>
            <h2 className="display text-xl mb-5">Шууд холбоо барих</h2>
            <div className="space-y-4">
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
                  <p className="text-sm font-medium">Утас</p>
                  <p className="text-xs text-stone">+976 9900-1234</p>
                </div>
              </a>
              <a href="https://instagram.com/kbridge.store" target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-4 group">
                <div className="w-11 h-11 bg-sand flex items-center justify-center shrink-0 group-hover:bg-ink transition-colors">
                  <svg className="group-hover:text-ivory transition-colors" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <rect width="20" height="20" x="2" y="2" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" x2="17.51" y1="6.5" y2="6.5"/>
                  </svg>
                </div>
                <div>
                  <p className="text-sm font-medium">Instagram</p>
                  <p className="text-xs text-stone">@kbridge.store</p>
                </div>
              </a>
            </div>
          </div>

          <div className="border-t border-line pt-8">
            <h2 className="display text-xl mb-4">Ажиллах цаг</h2>
            <div className="space-y-2 text-sm text-stone">
              {[['Даваа–Баасан', '09:00–18:00'], ['Бямба', '10:00–16:00'], ['Ням', 'Амарна']].map(([d, t]) => (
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
