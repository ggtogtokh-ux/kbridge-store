import { authedPost } from '@/lib/push';
import { supabase } from './auth';

export type Store = {
  id: string;
  owner_id: string;
  name: string;
  name_ko: string | null;
  category: string | null;
  description: string | null;
  avatar_url: string | null;
  logo_url?: string | null;
  cover_url?: string | null;
  description_ko?: string | null;
  description_en?: string | null;
  phone?: string | null;
  instagram?: string | null;
  facebook?: string | null;
  address?: string | null;
  shipping_note?: string | null;
  shipping_fee?: number | null;
  free_over?: number | null;
  is_active?: boolean | null;
  created_at: string;
  // Extended fields (optional, from joins)
  stores?: { name: string } | null;
};

export type DbProduct = {
  id: string;
  store_id: string;
  name: string;
  name_ko: string | null;
  category: string | null;
  price: number;
  original_price: number | null;
  stock: number;
  img_url: string | null;
  gallery_urls: string[] | null;
  description: string | null;
  free_shipping: boolean;
  sizes?: string[] | null;
  colors?: string[] | null;
  created_at: string;
};

export type DbOrder = {
  id: string;
  buyer_id: string | null;
  buyer_email?: string | null;
  product_id: string | null;
  product_name?: string | null;
  store_id: string | null;
  live_id: string | null;
  quantity: number;
  unit_price: number;
  total: number;
  status: 'pending' | 'confirmed' | 'shipping' | 'delivered' | 'cancelled';
  customer_name: string | null;
  phone: string | null;
  address: string | null;
  discount?: number | null;
  coupon_id?: string | null;
  payment_status?: 'unpaid' | 'paid' | null;
  paid_at?: string | null;
  carrier?: string | null;
  tracking_number?: string | null;
  shipped_at?: string | null;
  delivered_at?: string | null;
  size?: string | null;
  color?: string | null;
  shipping_fee?: number | null;
  /** rates fixed at the moment of payment (null = use the store's current rates) */
  commission_pct?: number | null;
  qpay_pct?: number | null;
  return_status?: 'requested' | 'approved' | 'rejected' | 'refunded' | null;
  return_reason?: string | null;
  return_note?: string | null;
  created_at: string;
};

export async function fetchAllStores(): Promise<Store[]> {
  if (!supabase) return [];
  const { data } = await supabase.from('stores').select('*').order('created_at', { ascending: false });
  return (data as Store[]) ?? [];
}

export async function fetchMyStore(userId: string): Promise<Store | null> {
  if (!supabase) return null;
  const { data } = await supabase.from('stores').select('*').eq('owner_id', userId).order('created_at', { ascending: true }).limit(1).maybeSingle();
  return (data as Store) ?? null;
}

export async function fetchStoreProducts(storeId: string): Promise<DbProduct[]> {
  if (!supabase) return [];
  const { data } = await supabase.from('products').select('*').eq('store_id', storeId).order('created_at', { ascending: false });
  return (data as DbProduct[]) ?? [];
}

export async function fetchProductsByIds(ids: string[]): Promise<(DbProduct & { store_name?: string })[]> {
  if (!supabase || !ids.length) return [];
  const { data } = await supabase.from('products').select('*, stores(name)').in('id', ids);
  return ((data ?? []) as (DbProduct & { stores?: { name: string } | null })[]).map((p) => ({ ...p, store_name: p.stores?.name }));
}

export async function fetchProductsByCategory(category: string, limit = 8): Promise<DbProduct[]> {
  if (!supabase) return [];
  const { data } = await supabase.from('products').select('*').eq('category', category).order('created_at', { ascending: false }).limit(limit);
  return (data as DbProduct[]) ?? [];
}

export async function fetchLatestProducts(limit = 8): Promise<DbProduct[]> {
  if (!supabase) return [];
  const { data } = await supabase.from('products').select('*').order('created_at', { ascending: false }).limit(limit);
  return (data as DbProduct[]) ?? [];
}

type Page<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;
/** The API returns at most 1000 rows at once: read page after page. */
let readFailed = false;
/** True when the last product feed could not be loaded (no connection), as opposed to being empty. */
export const feedFailed = () => readFailed;
async function readAll<T>(page: (from: number, to: number) => Page<T>, max = 20000): Promise<T[]> {
  const out: T[] = [];
  while (out.length < max) {
    const size = Math.min(1000, max - out.length);
    const { data, error } = await page(out.length, out.length + size - 1);
    if (error) { console.error('[readAll]', error.message); readFailed = true; break; }
    out.push(...(data ?? []));
    if ((data ?? []).length < size) break;
  }
  return out;
}

type ListedProduct = DbProduct & { store_name?: string };
let feedCache: ListedProduct[] | null = null;
/** The last loaded feed, so coming back from a product shows the list at once, at the same place. */
export const cachedProducts = () => feedCache;

/** Products of open stores, newest first (optionally one store's only). */
export async function fetchAllProducts(limit = 3000, storeId?: string): Promise<(DbProduct & { store_name?: string })[]> {
  if (!supabase) return [];
  const sb = supabase;
  readFailed = false;
  const data = await readAll<DbProduct & { stores?: { name: string; is_active?: boolean | null } }>((from, to) => {
    let q = sb.from('products').select('*, stores(name, is_active)').order('created_at', { ascending: false }).order('id').range(from, to);
    if (storeId) q = q.eq('store_id', storeId);
    return q;
  }, limit);
  // hide products of stores the seller switched to "closed"
  const list = data.filter((p) => p.stores?.is_active !== false).map((p) => ({ ...p, store_name: p.stores?.name }));
  if (!storeId && list.length) feedCache = list;
  return list;
}

export async function insertProduct(p: Omit<DbProduct, 'id' | 'created_at'>): Promise<DbProduct | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.from('products').insert(p).select().single();
  if (error) { console.error('[insertProduct]', error); return null; }
  return data as DbProduct;
}

export async function deleteProduct(id: string): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase.from('products').delete().eq('id', id);
  return !error;
}

export async function updateProduct(id: string, p: Partial<Omit<DbProduct, 'id' | 'created_at' | 'store_id'>>): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase.from('products').update(p).eq('id', id);
  if (error) console.error('[updateProduct]', error);
  return !error;
}

/**
 * Orders store `product_name` themselves; for old rows without it, look the names up
 * separately (no DB join needed — orders has no foreign key to products).
 */
async function withProductNames(orders: DbOrder[]): Promise<DbOrder[]> {
  const missing = [...new Set(orders.filter((o) => !o.product_name && o.product_id).map((o) => o.product_id as string))];
  if (!missing.length || !supabase) return orders;
  const { data } = await supabase.from('products').select('id, name').in('id', missing);
  const names = new Map(((data ?? []) as { id: string; name: string }[]).map((p) => [p.id, p.name]));
  return orders.map((o) => (o.product_name || !o.product_id ? o : { ...o, product_name: names.get(o.product_id) ?? null }));
}

function mergeProductName(o: Record<string, unknown>): DbOrder {
  const joined = o.products as { name: string } | null | undefined;
  return {
    ...(o as DbOrder),
    product_name: (o.product_name as string | null) ?? joined?.name ?? null,
  };
}

type Row = Record<string, unknown>;

export async function fetchStoreOrders(storeId: string): Promise<DbOrder[]> {
  if (!supabase) return [];
  const sb = supabase;
  const [rows, products] = await Promise.all([
    readAll<Row>((from, to) => sb.from('orders').select('*').eq('store_id', storeId).order('created_at', { ascending: false }).order('id').range(from, to)),
    readAll<{ id: string }>((from, to) => sb.from('products').select('id').eq('store_id', storeId).order('id').range(from, to)),
  ]);
  // very old orders have no store_id: find them through the product (in small groups, long URLs fail)
  const groups = Array.from({ length: Math.ceil(products.length / 80) }, (_, i) => products.slice(i * 80, i * 80 + 80).map((p) => p.id));
  const old = (await Promise.all(groups.map((ids) => sb.from('orders').select('*').is('store_id', null).in('product_id', ids)))).flatMap((r) => (r.data ?? []) as Row[]);
  return withProductNames([...rows, ...old].map(mergeProductName).sort((a, b) => b.created_at.localeCompare(a.created_at)));
}

export async function fetchUserOrders(userId: string): Promise<DbOrder[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('orders')
    .select('*')
    .eq('buyer_id', userId)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) console.error('[fetchUserOrders]', error);
  return withProductNames(((data ?? []) as Record<string, unknown>[]).map(mergeProductName));
}

export async function fetchAllOrders(): Promise<DbOrder[]> {
  if (!supabase) return [];
  const sb = supabase;
  const rows = await readAll<Row>((from, to) => sb.from('orders').select('*').order('created_at', { ascending: false }).order('id').range(from, to));
  return withProductNames(rows.map(mergeProductName));
}

export async function updateOrderStatus(id: string, status: DbOrder['status']): Promise<void> {
  if (!supabase) return;
  const patch: Record<string, unknown> = { status };
  if (status === 'shipping') patch.shipped_at = new Date().toISOString();
  let { error } = await supabase.from('orders').update(patch).eq('id', id);
  if (error && patch.shipped_at) ({ error } = await supabase.from('orders').update({ status }).eq('id', id)); // column not migrated yet
  if (!error) void authedPost('/api/orders/status-notify', { orderId: id });
}

/** Seller saves carrier + tracking number (also flips a pending/confirmed order to "shipping"). */
export async function updateOrderTracking(o: DbOrder, carrier: string, tracking: string): Promise<boolean> {
  if (!supabase) return false;
  const patch: Record<string, unknown> = { carrier: carrier.trim() || null, tracking_number: tracking.trim() || null };
  if (tracking.trim() && (o.status === 'pending' || o.status === 'confirmed')) {
    patch.status = 'shipping';
    patch.shipped_at = new Date().toISOString();
  }
  const { error } = await supabase.from('orders').update(patch).eq('id', o.id);
  if (error) { console.error('[updateOrderTracking]', error.message); return false; }
  void authedPost('/api/orders/status-notify', { orderId: o.id });
  return true;
}
