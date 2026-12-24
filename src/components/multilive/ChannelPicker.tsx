'use client';

import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import { PLATFORM, PLATFORMS, type Channel, type Platform } from '@/lib/channels';
import { useT } from '@/lib/tx';
import { liveApi } from './api';

const input = 'w-full h-11 px-3 rounded-lg border border-line bg-paper text-[14px] outline-none focus:border-ink';
const DAY = 86400e3;
const isOld = (c: Channel) => !PLATFORM[c.platform].reusable && Date.now() - Date.parse(c.updated_at) > DAY / 4;

/** Saved Facebook / Instagram / TikTok / YouTube channels with a switch each, and the form to add one. */
export default function ChannelPicker({ on, onChange, busy }: { on: string[]; onChange: (ids: string[]) => void; busy?: boolean }) {
  const M = useT().multi;
  const [list, setList] = useState<Channel[] | null>(null);
  const [form, setForm] = useState<{ id?: string; platform: Platform; server: string; key: string; name: string } | null>(null);
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try { setList((await liveApi<{ channels: Channel[] }>('channels')).channels); setErr(''); }
    catch (e) { setList([]); setErr((e as Error).message); }
  }, []);
  useEffect(() => { load(); }, [load]); // eslint-disable-line react-hooks/set-state-in-effect

  async function save() {
    if (!form) return;
    setSaving(true); setErr('');
    try {
      const { id } = await liveApi<{ id: string }>('channels', 'POST', form);
      await load();
      onChange([...new Set([...on.filter((x) => x !== id), id])]);
      setForm(null);
    } catch (e) {
      const m = (e as Error).message;
      setErr((M.errs as Record<string, string>)[m] ?? m);
    }
    setSaving(false);
  }
  async function remove(c: Channel) {
    if (!confirm(M.delAsk(PLATFORM[c.platform].label))) return;
    try { await liveApi('channels', 'DELETE', { id: c.id }); onChange(on.filter((x) => x !== c.id)); load(); } catch (e) { setErr((e as Error).message); }
  }

  if (!list) return <div className="h-12 rounded-lg bg-sand animate-pulse" />;
  const P = form && PLATFORM[form.platform];
  return (
    <div className="space-y-2">
      {list.map((c) => {
        const active = on.includes(c.id), I = PLATFORM[c.platform];
        return (
          <div key={c.id} className={`rounded-xl border p-3 ${active ? 'border-ink bg-paper' : 'border-line'}`}>
            <div className="flex items-center gap-3">
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: I.color }} />
              <span className="flex-1 min-w-0">
                <span className="block text-[14.5px] font-semibold truncate">{c.name || I.label}</span>
                <span className="block text-[12px] text-stone truncate">{c.name ? `${I.label} · ` : ''}{c.key_hint}</span>
              </span>
              <button type="button" onClick={() => setForm({ id: c.id, platform: c.platform, server: c.server_url === I.server ? '' : c.server_url, key: '', name: c.name ?? '' })} aria-label={M.newKey} className="w-9 h-9 flex items-center justify-center text-stone"><Pencil size={15} /></button>
              <button type="button" onClick={() => remove(c)} aria-label={M.del} className="w-9 h-9 flex items-center justify-center text-stone"><Trash2 size={15} /></button>
              <button type="button" role="switch" aria-checked={active} aria-label={c.name || I.label} disabled={busy} onClick={() => onChange(active ? on.filter((x) => x !== c.id) : [...on, c.id])}
                className={`w-12 h-7 rounded-full p-0.5 transition-colors shrink-0 disabled:opacity-50 ${active ? 'bg-emerald-600' : 'bg-line'}`}>
                <span className={`block w-6 h-6 rounded-full bg-ivory transition-transform ${active ? 'translate-x-5' : ''}`} />
              </button>
            </div>
            {active && isOld(c) && <p className="mt-2 text-[12.5px] text-amber-800 bg-amber-50 rounded-lg px-2.5 py-2">{M.oldKey(I.label)}</p>}
          </div>
        );
      })}

      {form && P ? (
        <div className="rounded-xl border border-ink bg-paper p-4 space-y-3">
          {!form.id && (
            <div className="flex flex-wrap gap-1.5">
              {PLATFORMS.map((p) => (
                <button key={p} type="button" onClick={() => setForm({ ...form, platform: p, server: '', key: '' })}
                  className={`h-9 px-3 rounded-full border text-[13px] ${form.platform === p ? 'bg-ink text-ivory border-ink' : 'border-line'}`}>{PLATFORM[p].label}</button>
              ))}
            </div>
          )}
          <ol className="text-[13px] text-stone leading-relaxed list-decimal pl-4 space-y-1">
            {M.how[form.platform].map((s) => <li key={s}>{s}</li>)}
          </ol>
          {P.link && <a href={P.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-[13px] font-semibold underline underline-offset-4">{M.openSite(P.label)} <ExternalLink size={13} /></a>}
          {(!P.server || form.server) && (
            <label className="block text-[12.5px] text-stone">{M.server}
              <input value={form.server} onChange={(e) => setForm({ ...form, server: e.target.value })} placeholder="rtmps://…" autoCapitalize="none" autoCorrect="off" spellCheck={false} className={`${input} mt-1`} />
            </label>
          )}
          <label className="block text-[12.5px] text-stone">{M.key}
            <input type="password" value={form.key} onChange={(e) => setForm({ ...form, key: e.target.value })} autoComplete="off" className={`${input} mt-1`} />
          </label>
          <label className="block text-[12.5px] text-stone">{M.label}
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={60} className={`${input} mt-1`} />
          </label>
          <p className="text-[12px] text-stone">{M.keySafe}</p>
          {err && <p role="alert" className="text-[13px] text-live">{err}</p>}
          <div className="flex gap-2">
            <button type="button" onClick={() => { setForm(null); setErr(''); }} className="flex-1 h-11 rounded-full border border-line text-[14px]">{M.cancel}</button>
            <button type="button" onClick={save} disabled={saving || !form.key.trim()} className="flex-1 h-11 rounded-full bg-ink text-ivory text-[14px] font-semibold disabled:opacity-40">{saving ? '…' : M.save}</button>
          </div>
        </div>
      ) : (
        <>
          {err && <p role="alert" className="text-[13px] text-live">{err}</p>}
          <button type="button" onClick={() => setForm({ platform: 'facebook', server: '', key: '', name: '' })} className="w-full h-11 rounded-xl border border-dashed border-stone/50 text-[14px] font-medium flex items-center justify-center gap-2"><Plus size={16} /> {M.add}</button>
        </>
      )}
    </div>
  );
}
