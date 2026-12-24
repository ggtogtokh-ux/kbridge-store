'use client';

import TrackingLine from '@/components/ui/TrackingLine';
import { useState } from 'react';
import { Search, Package, ChevronRight } from 'lucide-react';
import { fmtPrice } from '@/lib/catalog';
import type { DbOrder } from '@/lib/db';
import { useT } from '@/lib/tx';

const statusCls: Record<string, string> = {
  pending:   'bg-sand text-stone',
  confirmed: 'bg-line text-stone',
  shipping:  'bg-ink/90 text-ivory',
  delivered: 'bg-emerald-50 text-emerald-700',
  cancelled: 'bg-live/10 text-live',
};

export default function TrackPage() {
  const x = useT();
  const T = x.track;
  const [query, setQuery] = useState('');
  const [orders, setOrders] = useState<DbOrder[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setSearched(true);
    const res = await fetch('/api/orders/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: query.trim() }),
    }).catch(() => null);
    const j = res ? await res.json().catch(() => ({})) : {};
    setOrders((j.orders as DbOrder[]) ?? []);
    setLoading(false);
  }

  return (
    <div className="container-lux pt-6 md:pt-20 pb-32 max-w-2xl">
      <span className="eyebrow">{T.eyebrow}</span>
      <h1 className="display text-[36px] md:text-[72px] mt-2 md:mt-3 mb-6 md:mb-12">{T.title}</h1>

      <form onSubmit={handleSearch} className="flex gap-2 mb-10">
        <div className="flex-1 min-w-0 flex items-center border border-line focus-within:border-ink transition-colors">
          <Search size={16} className="ml-4 text-mute shrink-0" />
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder={T.ph}
            className="flex-1 min-w-0 bg-transparent px-3 py-3 text-sm outline-none placeholder:text-mute"
          />
        </div>
        <button type="submit" disabled={loading || !query.trim()} className="btn btn-ink h-12 px-5! shrink-0 text-xs disabled:opacity-50">
          {loading ? <span className="w-4 h-4 border-2 border-ivory/30 border-t-ivory rounded-full animate-spin" /> : x.common.search}
        </button>
      </form>

      {!searched && (
        <div className="text-center py-16 text-stone">
          <Package size={40} strokeWidth={1} className="mx-auto mb-4 text-mute" />
          <p className="text-sm max-w-xs mx-auto">{T.hint}</p>
        </div>
      )}

      {searched && !loading && orders !== null && (
        orders.length === 0 ? (
          <div className="border border-dashed border-line py-16 text-center">
            <p className="text-sm text-stone mb-1">{T.none}</p>
            <p className="text-xs text-mute">{T.noneSub}</p>
          </div>
        ) : (
          <div>
            <p className="text-xs text-stone mb-5">{T.found(orders.length)}</p>
            <div className="border-t border-line divide-y divide-line">
              {orders.map(o => (
                <div key={o.id} className="py-6 flex items-start gap-4">
                  <div className="w-14 h-18 bg-sand flex items-center justify-center shrink-0">
                    <Package size={20} strokeWidth={1} className="text-mute" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{o.product_name ?? x.common.product}</p>
                    <p className="text-xs text-stone mt-0.5">{[o.size, o.color, x.common.pcs(o.quantity)].filter(Boolean).join(' · ')} · {new Date(o.created_at).toLocaleDateString('mn-MN')}</p>
                    {o.address && <p className="text-xs text-mute mt-0.5 truncate">{o.address}</p>}
                    <TrackingLine carrier={o.carrier} tracking={o.tracking_number} className="mt-1" />
                  </div>
                  <div className="text-right shrink-0 space-y-2">
                    <p className="text-sm tabular-nums">{fmtPrice(o.total ?? o.unit_price)}</p>
                    <span className={`inline-block text-[10px] px-2 py-1 font-medium ${statusCls[o.status] ?? 'bg-sand text-stone'}`}>
                      {(x.status as Record<string, string>)[o.status] ?? o.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )
      )}

      <div className="mt-16 bg-sand p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
        <div>
          <p className="text-sm font-medium">{T.q}</p>
          <p className="text-xs text-stone mt-1">{T.qSub}</p>
        </div>
        <a href="/contact" className="btn btn-ink h-10 px-5 text-xs flex items-center gap-2 shrink-0">
          {T.contact} <ChevronRight size={14} />
        </a>
      </div>
    </div>
  );
}
