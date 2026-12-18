'use client';

import { useState } from 'react';
import { supabase } from '@/lib/auth';
import { Search, Package, ChevronRight } from 'lucide-react';
import { fmtPrice } from '@/lib/catalog';
import type { DbOrder } from '@/lib/db';

const statusLabel: Record<string, string> = {
  pending:   'Хүлээгдэж байна',
  confirmed: 'Баталгаажсан',
  shipping:  'Хүргэгдэж байна',
  delivered: 'Хүлээн авсан',
  cancelled: 'Цуцлагдсан',
};
const statusCls: Record<string, string> = {
  pending:   'bg-sand text-stone',
  confirmed: 'bg-line text-stone',
  shipping:  'bg-ink/90 text-ivory',
  delivered: 'bg-emerald-50 text-emerald-700',
  cancelled: 'bg-live/10 text-live',
};

export default function TrackPage() {
  const [query, setQuery] = useState('');
  const [orders, setOrders] = useState<DbOrder[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim() || !supabase) return;
    setLoading(true);
    setSearched(true);
    const q = query.trim();
    const isPhone = /^\d/.test(q);
    const { data } = await supabase
      .from('orders')
      .select('*')
      .eq(isPhone ? 'phone' : 'buyer_email', q)
      .order('created_at', { ascending: false })
      .limit(20);
    setOrders((data as DbOrder[]) ?? []);
    setLoading(false);
  }

  return (
    <div className="container-lux pt-14 md:pt-20 pb-32 max-w-2xl">
      <span className="eyebrow">Захиалга</span>
      <h1 className="display text-[52px] md:text-[72px] mt-3 mb-12">Захиалга шалгах</h1>

      <form onSubmit={handleSearch} className="flex gap-3 mb-12">
        <div className="flex-1 flex items-center border border-line focus-within:border-ink transition-colors">
          <Search size={16} className="ml-4 text-mute shrink-0" />
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Утасны дугаар эсвэл и-мэйл хаяг"
            className="flex-1 bg-transparent px-3 py-3 text-sm outline-none placeholder:text-mute"
          />
        </div>
        <button type="submit" disabled={loading || !query.trim()} className="btn btn-ink h-12 px-6 text-xs disabled:opacity-50">
          {loading ? <span className="w-4 h-4 border-2 border-ivory/30 border-t-ivory rounded-full animate-spin" /> : 'Хайх'}
        </button>
      </form>

      {!searched && (
        <div className="text-center py-16 text-stone">
          <Package size={40} strokeWidth={1} className="mx-auto mb-4 text-mute" />
          <p className="text-sm">Захиалга хийхдээ ашигласан утасны дугаар эсвэл<br />и-мэйл хаягаа оруулна уу.</p>
        </div>
      )}

      {searched && !loading && orders !== null && (
        orders.length === 0 ? (
          <div className="border border-dashed border-line py-16 text-center">
            <p className="text-sm text-stone mb-1">Захиалга олдсонгүй</p>
            <p className="text-xs text-mute">Утасны дугаар эсвэл и-мэйл хаягаа шалгаад дахин оролдоно уу.</p>
          </div>
        ) : (
          <div>
            <p className="text-xs text-stone mb-5">{orders.length} захиалга олдлоо</p>
            <div className="border-t border-line divide-y divide-line">
              {orders.map(o => (
                <div key={o.id} className="py-6 flex items-start gap-4">
                  <div className="w-14 h-18 bg-sand flex items-center justify-center shrink-0">
                    <Package size={20} strokeWidth={1} className="text-mute" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{o.product_name ?? 'Бараа'}</p>
                    <p className="text-xs text-stone mt-0.5">{o.quantity}ш · {new Date(o.created_at).toLocaleDateString('mn-MN')}</p>
                    {o.address && <p className="text-xs text-mute mt-0.5 truncate">{o.address}</p>}
                  </div>
                  <div className="text-right shrink-0 space-y-2">
                    <p className="text-sm tabular-nums">{fmtPrice(o.total ?? o.unit_price)}</p>
                    <span className={`inline-block text-[10px] px-2 py-1 font-medium ${statusCls[o.status] ?? 'bg-sand text-stone'}`}>
                      {statusLabel[o.status] ?? o.status}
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
          <p className="text-sm font-medium">Асуулт байна уу?</p>
          <p className="text-xs text-stone mt-1">Захиалгатай холбоотой тусламж авахыг хүсвэл холбогдоорой.</p>
        </div>
        <a href="/contact" className="btn btn-ink h-10 px-5 text-xs flex items-center gap-2 shrink-0">
          Холбоо барих <ChevronRight size={14} />
        </a>
      </div>
    </div>
  );
}
