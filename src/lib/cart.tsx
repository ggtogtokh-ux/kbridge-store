'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/lib/auth';
import type { Product } from '@/lib/catalog';
import { hasOptions, OptionSheet } from '@/components/ui/OptionPicker';

export type CartLine = {
  key: string; // productId + size + color
  productId: string;
  name: string;
  brand: string;
  img: string;
  price: number;
  size?: string;
  color?: string;
  qty: number;
  liveId?: string; // order came from a live session
};

type CartCtx = {
  lines: CartLine[];
  count: number;
  total: number;
  open: boolean;
  setOpen: (v: boolean) => void;
  /** which side of the cart window is showing */
  tab: 'cart' | 'saved';
  setTab: (t: 'cart' | 'saved') => void;
  openSaved: () => void;
  add: (line: Omit<CartLine, 'key' | 'qty'>, qty?: number, quiet?: boolean) => void;
  /** Add from a list / live: asks for size and colour first when the product has them. `quiet` keeps the cart drawer closed. */
  addProduct: (p: Product, o?: { price?: number; liveId?: string; quiet?: boolean; onAdded?: () => void }) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;
};

const Ctx = createContext<CartCtx | null>(null);
const STORAGE_KEY = 'kbridge-cart-v1';

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [open, setOpenRaw] = useState(false);
  const [tab, setTab] = useState<'cart' | 'saved'>('cart');
  const setOpen = useCallback((v: boolean) => { if (v) setTab('cart'); setOpenRaw(v); }, []);
  const openSaved = useCallback(() => { setTab('saved'); setOpenRaw(true); }, []);
  const [ready, setReady] = useState(false);
  const { user } = useAuth();

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setLines(JSON.parse(raw));
    } catch {}
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(lines)); } catch {}
  }, [lines, ready]);

  const add = useCallback<CartCtx['add']>((line, qty = 1, quiet = false) => {
    const key = `${line.productId}:${line.size ?? ''}${line.color ? `:${line.color}` : ''}`;
    setLines((prev) => {
      const hit = prev.find((l) => l.key === key);
      if (hit) return prev.map((l) => (l.key === key ? { ...l, qty: l.qty + qty, price: line.price, liveId: line.liveId ?? l.liveId } : l));
      return [...prev, { ...line, key, qty }];
    });
    if (!quiet) setOpen(true);
  }, [setOpen]);

  const [ask, setAsk] = useState<{ p: Product; price: number; done: (c: { size?: string; color?: string }) => void } | null>(null);
  const addProduct = useCallback<CartCtx['addProduct']>((p, o = {}) => {
    const price = o.price ?? p.price;
    const done = (c: { size?: string; color?: string }) => {
      add({ productId: p.id, name: p.name, brand: p.brand, img: p.img, price, liveId: o.liveId, ...c }, 1, o.quiet);
      o.onAdded?.();
    };
    if (hasOptions(p)) setAsk({ p, price, done }); else done({});
  }, [add]);

  const setQty = useCallback((key: string, qty: number) => {
    setLines((prev) => (qty <= 0 ? prev.filter((l) => l.key !== key) : prev.map((l) => (l.key === key ? { ...l, qty } : l))));
  }, []);

  const remove = useCallback((key: string) => setLines((prev) => prev.filter((l) => l.key !== key)), []);
  const clear = useCallback(() => setLines([]), []);

  const value = useMemo<CartCtx>(() => ({
    lines,
    count: lines.reduce((s, l) => s + l.qty, 0),
    total: lines.reduce((s, l) => s + l.qty * l.price, 0),
    open, setOpen, tab, setTab, openSaved, add, addProduct, setQty, remove, clear,
  }), [lines, open, setOpen, tab, openSaved, add, addProduct, setQty, remove, clear]);
  void user;

  return (
    <Ctx.Provider value={value}>
      {children}
      {ask && <OptionSheet key={ask.p.id} p={ask.p} price={ask.price} onClose={() => setAsk(null)} onDone={(c) => { ask.done(c); setAsk(null); }} />}
    </Ctx.Provider>
  );
}

export function useCart() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useCart must be used inside CartProvider');
  return c;
}
