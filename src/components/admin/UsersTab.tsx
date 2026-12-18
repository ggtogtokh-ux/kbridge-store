'use client';

import { useCallback, useEffect, useState } from 'react';
import { Search, Store as StoreIcon, ShieldCheck, ShoppingBag, User } from 'lucide-react';
import { supabase, useAuth } from '@/lib/auth';
import { useT } from '@/lib/tx';

type Role = 'buyer' | 'seller' | 'admin';
type UserRow = { id: string; email: string; name: string | null; role: Role; created_at: string | null; store: string | null };

async function authed(init?: RequestInit): Promise<RequestInit> {
  const token = supabase ? (await supabase.auth.getSession()).data.session?.access_token : undefined;
  return { ...init, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(init?.headers ?? {}) } };
}

const ROLE_STYLE: Record<Role, string> = {
  admin: 'bg-ink text-ivory',
  seller: 'bg-gold/25 text-ink',
  buyer: 'bg-sand text-stone',
};

/** Admin-only: find users and switch their role (buyer / seller / admin) from the web. */
export default function UsersTab() {
  const { user } = useAuth();
  const U = useT().users;
  const [q, setQ] = useState('');
  const [role, setRole] = useState<Role | 'all'>('all');
  const [rows, setRows] = useState<UserRow[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const label = (r: Role) => (r === 'admin' ? U.admin : r === 'seller' ? U.seller : U.buyer);

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (role !== 'all') params.set('role', role);
    const res = await fetch(`/api/admin/users?${params}`, await authed()).catch(() => null);
    const j = res ? await res.json().catch(() => null) : null;
    if (!res?.ok || !j) { setMsg({ ok: false, text: `${U.loadFail}${j?.error ? `: ${j.error}` : ''}` }); setLoading(false); return; }
    setRows(j.users); setCounts(j.counts); setLoading(false);
  }, [q, role, U.loadFail]);

  // debounce search
  useEffect(() => {
    const t = setTimeout(load, q ? 350 : 0);
    return () => clearTimeout(t);
  }, [load, q]);

  async function change(row: UserRow, next: Role) {
    if (next === row.role) return;
    if (row.id === user?.id && next !== 'admin') { setMsg({ ok: false, text: U.selfDemote }); return; }
    const ok = confirm(next === 'admin' ? U.confirmAdmin(row.email) : U.confirmRole(row.email, label(next)));
    if (!ok) return;
    setBusy(row.id); setMsg(null);
    const res = await fetch('/api/admin/users', await authed({ method: 'POST', body: JSON.stringify({ userId: row.id, role: next }) })).catch(() => null);
    const j = res ? await res.json().catch(() => null) : null;
    setBusy(null);
    if (!res?.ok) { setMsg({ ok: false, text: j?.error === 'self-demote' ? U.selfDemote : (j?.error ?? 'Error') }); return; }
    setRows((rs) => rs.map((r) => (r.id === row.id ? { ...r, role: next } : r)));
    setMsg({ ok: true, text: U.changed(row.email, label(next)) });
    setTimeout(() => setMsg(null), 3500);
  }

  const chips: [Role | 'all', string, number | undefined][] = [
    ['all', U.all, counts.all], ['seller', U.seller, counts.seller], ['admin', U.admin, counts.admin], ['buyer', U.buyer, counts.buyer],
  ];

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={U.search}
          type="search"
          autoCapitalize="none"
          className="w-full h-12 pl-10 pr-4 rounded-xl border border-line bg-paper text-[15px] outline-none focus:border-ink"
        />
      </div>

      <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
        {chips.map(([k, l, n]) => (
          <button
            key={k}
            onClick={() => setRole(k)}
            className={`shrink-0 h-9 px-3.5 rounded-full text-[13px] border transition-colors ${role === k ? 'bg-ink text-ivory border-ink' : 'border-line text-stone'}`}
          >
            {l}{n !== undefined && <span className="ml-1 opacity-60 tabular-nums">{n}</span>}
          </button>
        ))}
      </div>

      {msg && <p className={`text-[13px] px-3 py-2 rounded-lg ${msg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-live/10 text-live'}`}>{msg.text}</p>}

      {loading ? (
        <div className="py-12 flex justify-center"><span className="w-6 h-6 border-2 border-line border-t-ink rounded-full animate-spin" /></div>
      ) : rows.length === 0 ? (
        <p className="py-12 text-center text-sm text-stone">{U.none}</p>
      ) : (
        <ul className="divide-y divide-line border border-line rounded-xl bg-paper overflow-hidden">
          {rows.map((r) => (
            <li key={r.id} className="p-4 flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <span className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${ROLE_STYLE[r.role]}`}>
                  {r.role === 'admin' ? <ShieldCheck size={18} /> : r.role === 'seller' ? <StoreIcon size={18} /> : <User size={18} />}
                </span>
                <div className="min-w-0">
                  <p className="text-[14px] font-medium truncate">
                    {r.email}
                    {r.id === user?.id && <span className="ml-1.5 text-[11px] text-stone">({U.you})</span>}
                  </p>
                  <p className="text-[12px] text-stone truncate flex items-center gap-1">
                    {r.name && <span>{r.name} ·</span>}
                    {r.store ? <><ShoppingBag size={11} /> {r.store}</> : <span>{U.noStore}</span>}
                    {r.created_at && <span>· {new Date(r.created_at).toLocaleDateString()}</span>}
                  </p>
                </div>
              </div>
              <div className="flex bg-sand rounded-full p-0.5 self-start sm:self-auto shrink-0">
                {(['buyer', 'seller', 'admin'] as Role[]).map((k) => (
                  <button
                    key={k}
                    disabled={busy === r.id}
                    onClick={() => change(r, k)}
                    className={`h-8 px-3 rounded-full text-[12px] transition-colors disabled:opacity-50 ${r.role === k ? (k === 'admin' ? 'bg-ink text-ivory' : k === 'seller' ? 'bg-gold text-ink font-semibold' : 'bg-paper text-ink') : 'text-stone'}`}
                  >
                    {busy === r.id && r.role !== k ? '…' : label(k)}
                  </button>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="text-[12px] text-stone">{U.hint}</p>
    </div>
  );
}
