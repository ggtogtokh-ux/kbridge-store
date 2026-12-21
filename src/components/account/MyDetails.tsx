'use client';

import { useState } from 'react';
import { User, Phone, MapPin, Pencil } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useMyProfile, saveMyProfile } from '@/lib/profile';
import { useT } from '@/lib/tx';

/** "My details" card on the account page: name / phone / delivery address, editable. */
export default function MyDetails() {
  const { user } = useAuth();
  const M = useT().me;
  const { profile } = useMyProfile();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', address: '' });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  if (!user) return null;

  const start = () => {
    setForm({ name: profile?.name ?? user.name ?? '', phone: profile?.phone ?? '', address: profile?.address ?? '' });
    setMsg(null);
    setEditing(true);
  };

  const save = async () => {
    setBusy(true);
    const err = await saveMyProfile(user.id, form);
    setBusy(false);
    if (err) { setMsg({ ok: false, text: err }); return; }
    setEditing(false);
    setMsg({ ok: true, text: M.saved });
    setTimeout(() => setMsg(null), 2500);
  };

  const input = 'w-full h-11 px-3.5 rounded-xl border border-line bg-paper text-[15px] outline-none focus:border-ink';
  const rows: [typeof User, string, string][] = [
    [User, M.name, profile?.name || user.name || ''],
    [Phone, M.phone, profile?.phone || ''],
    [MapPin, M.address, profile?.address || ''],
  ];

  return (
    <section className="bg-paper rounded-2xl p-4">
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-[15px] font-bold">{M.info}</h2>
        {!editing && (
          <button onClick={start} className="h-8 px-3 rounded-full border border-line text-[12.5px] flex items-center gap-1">
            <Pencil size={12} /> {M.edit}
          </button>
        )}
      </div>

      {editing ? (
        <div className="space-y-3">
          <div>
            <label className="block text-[12px] text-stone mb-1">{M.name}</label>
            <input className={input} value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} autoComplete="name" />
          </div>
          <div>
            <label className="block text-[12px] text-stone mb-1">{M.phone}</label>
            <input className={input} value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} inputMode="tel" autoComplete="tel" placeholder="99001234" />
          </div>
          <div>
            <label className="block text-[12px] text-stone mb-1">{M.address}</label>
            <textarea className={`${input} h-auto py-2.5 resize-none`} rows={2} value={form.address} onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))} autoComplete="street-address" placeholder={M.addressPh} />
          </div>
          {msg && !msg.ok && <p className="text-[12.5px] text-live">{msg.text}</p>}
          <div className="flex gap-2 pt-1">
            <button onClick={() => setEditing(false)} className="flex-1 h-11 rounded-xl border border-line text-[14px]">{M.cancel}</button>
            <button onClick={save} disabled={busy} className="flex-1 h-11 rounded-xl bg-ink text-ivory text-[14px] font-semibold disabled:opacity-50">
              {busy ? M.saving : M.save}
            </button>
          </div>
        </div>
      ) : (
        <>
          <ul className="divide-y divide-line">
            {rows.map(([Icon, label, value]) => (
              <li key={label} className="flex items-start gap-3 py-2.5">
                <Icon size={17} strokeWidth={1.5} className="text-stone mt-0.5 shrink-0" />
                <span className="w-28 shrink-0 text-[13px] text-stone">{label}</span>
                <span className={`flex-1 text-[14px] break-words ${value ? '' : 'text-mute'}`}>{value || M.empty}</span>
              </li>
            ))}
          </ul>
          <p className="text-[11.5px] text-stone mt-1">{msg?.ok ? <span className="text-emerald-700">{msg.text}</span> : M.hint}</p>
        </>
      )}
    </section>
  );
}
