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

export async function fetchProductsByIds(ids: string[]): Promise<DbProduct[]> {
  if (!supabase || !ids.length) return [];
  const { data } = await supabase.from('products').select('*').in('id', ids);
  return (data as DbProduct[]) ?? [];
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

export async function fetchAllProducts(limit = 200): Promise<(DbProduct & { store_name?: string })[]> {
  if (!supabase) return [];
  const { data } = await supabase
    .from('products')
    .select('*, stores(name, is_active)')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (!data) return [];
  // hide products of stores the seller switched to "closed"
  return (data as (DbProduct & { stores?: { name: string; is_active?: boolean | null } })[])
    .filter(p => p.stores?.is_active !== false)
    .map(p => ({
    ...p,
    store_name: p.stores?.name,
  }));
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

export async function createOrder(o: Omit<DbOrder, 'id' | 'created_at' | 'product'>): Promise<DbOrder | null> {
  if (!supabase) { console.error('[createOrder] supabase is null'); return null; }
  const { data, error } = await supabase.from('orders').insert(o).select().single();
  if (error) { console.error('[createOrder] error:', error.message, error.details, error.hint); return null; }
  // stock is decreased by the `trg_orders_decrease_stock` DB trigger (supabase_seller_scope.sql)
  void authedPost('/api/orders/notify', { orderIds: [data.id] }); // push "new order" to the seller
  return data as DbOrder;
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

export async function fetchStoreOrders(storeId: string): Promise<DbOrder[]> {
  if (!supabase) return [];
  const { data: products } = await supabase.from('products').select('id').eq('store_id', storeId);
  const ids = (products ?? []).map((p: { id: string }) => p.id);
  let query = supabase
    .from('orders')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);
  if (ids.length > 0) {
    query = query.or(`store_id.eq.${storeId},product_id.in.(${ids.join(',')})`);
  } else {
    query = query.eq('store_id', storeId);
  }
  const { data, error } = await query;
  if (error) console.error('[fetchStoreOrders]', error);
  return withProductNames(((data ?? []) as Record<string, unknown>[]).map(mergeProductName));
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
  const { data, error } = await supabase
    .from('orders')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) console.error('[fetchAllOrders]', error);
  return withProductNames(((data ?? []) as Record<string, unknown>[]).map(mergeProductName));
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
