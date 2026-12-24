'use client';

import { useEffect, useRef, useState } from 'react';
import { Send, X } from 'lucide-react';
import { supabase, useAuth } from '@/lib/auth';
import { useT } from '@/lib/tx';

type Msg = { key: string; user: string; text: string; kind?: string };

/** The site's chat for the seller while filming with another device: read, answer as host, remove. */
export default function LiveChat({ sessionId, host, onViewers }: { sessionId: string; host: string; onViewers: (n: number) => void }) {
  const x = useT();
  const { user } = useAuth();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const seen = useRef(onViewers);
  useEffect(() => { seen.current = onViewers; });

  useEffect(() => {
    if (!supabase) return;
    const sb = supabase;
    const add = (m: Msg) => setMsgs((l) => (l.some((v) => v.key === m.key) ? l : [...l.slice(-150), m]));
    sb.from('live_chat_messages').select('id, user_name, text, kind').eq('live_id', sessionId).neq('kind', 'hidden').order('created_at', { ascending: false }).limit(100)
      .then(({ data }) => setMsgs((data ?? []).reverse().map((r) => ({ key: r.id, user: r.user_name, text: r.text, kind: r.kind }))));
    const ch = sb.channel(`live-room-${sessionId}`, { config: { broadcast: { self: false } } })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'live_chat_messages', filter: `live_id=eq.${sessionId}` }, ({ new: r }) => add({ key: r.id, user: r.user_name, text: r.text, kind: r.kind }))
      .on('broadcast', { event: 'chat' }, ({ payload }) => { if (payload.key) add({ key: payload.key, user: String(payload.userName ?? ''), text: String(payload.text ?? '').slice(0, 300) }); })
      .on('broadcast', { event: 'activity' }, ({ payload }) => add({ key: crypto.randomUUID(), user: String(payload.name ?? '**'), text: '', kind: payload.kind === 'order' ? 'buy' : 'cart' }))
      .on('presence', { event: 'sync' }, () => seen.current(Object.keys(ch.presenceState()).length))
      .subscribe();
    return () => { ch.unsubscribe(); };
  }, [sessionId]);
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight }); }, [msgs]);

  function send() {
    const t = text.trim();
    if (!t || !supabase) return;
    const key = crypto.randomUUID();
    setText(''); setMsgs((l) => [...l, { key, user: host, text: t, kind: 'host' }]);
    supabase.from('live_chat_messages').insert({ id: key, live_id: sessionId, user_name: host, user_key: user?.id ?? 'host', text: t, kind: 'host' })
      .then(({ error }) => { if (error) { setMsgs((l) => l.filter((m) => m.key !== key)); setText(t); } });
  }
  const hide = (key: string) => supabase?.rpc('hide_chat', { p_id: key }).then(({ error }) => { if (!error) setMsgs((l) => l.filter((m) => m.key !== key)); });

  return (
    <div>
      <div ref={box} className="h-72 overflow-y-auto rounded-xl border border-line bg-paper p-3 space-y-1.5">
        {!msgs.length && <p className="text-[13px] text-stone">{x.multi.chatEmpty}</p>}
        {msgs.map((m) => m.kind === 'buy' || m.kind === 'cart' ? (
          <p key={m.key} className="text-[13px] font-semibold">{m.kind === 'buy' ? `🛍 ${x.live.purchased(m.user)}` : `🛒 ${x.live.addedCart(m.user)}`}</p>
        ) : (
          <div key={m.key} className="flex items-start gap-1 text-[14px] leading-snug">
            <button type="button" onClick={() => m.kind !== 'host' && setText(`@${m.user} `)} className="flex-1 text-left py-1 break-words"><b className={m.kind === 'host' ? 'text-live' : 'text-stone'}>{m.user}</b> {m.text}</button>
            <button type="button" onClick={() => hide(m.key)} aria-label={x.inbox.hide} className="w-8 h-8 shrink-0 text-mute flex items-center justify-center"><X size={14} /></button>
          </div>
        ))}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); send(); }} className="mt-2 flex gap-2">
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder={x.multi.reply} maxLength={300} enterKeyHint="send" className="flex-1 min-w-0 h-11 px-4 rounded-full border border-line bg-paper text-[14px] outline-none focus:border-ink" />
        <button type="submit" disabled={!text.trim()} aria-label={x.common.send} className="w-11 h-11 rounded-full bg-ink text-ivory flex items-center justify-center disabled:opacity-40"><Send size={16} /></button>
      </form>
    </div>
  );
}
