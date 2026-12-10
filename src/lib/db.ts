import { supabase } from './auth';

export type Store = {
  id: string;
  owner_id: string;
  name: string;
  name_ko: string | null;
  category: string | null;
  description: string | null;
  avatar_url: string | null;
  created_at: string;
};

export type DbProduct = {
  id: string;
  store_id: string;
  name: string;
  name_ko: string | null;
  price: number;
  original_price: number | null;
  stock: number;
  img_url: string | null;
  description: string | null;
  free_shipping: boolean;
  created_at: string;
};

export type DbOrder = {
  id: string;
  buyer_id: string | null;
  product_id: string | null;
  store_id: string | null;
  live_id: string | null;
  quantity: number;
  price: number;
  status: 'pending' | 'confirmed' | 'shipping' | 'delivered' | 'cancelled';
  customer_name: string | null;
  phone: string | null;
  address: string | null;
  created_at: string;
  product?: DbProduct | null;
};

export async function fetchAllStores(): Promise<Store[]> {
  if (!supabase) return [];
  const { data } = await supabase.from('stores').select('*').order('created_at', { ascending: false });
  return (data as Store[]) ?? [];
}

export async function fetchOrCreateStore(userId: string, name: string): Promise<Store | null> {
  if (!supabase) return null;
  const { data: existing } = await supabase.from('stores').select('*').eq('owner_id', userId).order('created_at', { ascending: true }).limit(1).maybeSingle();
  if (existing) return existing as Store;
  const { data, error } = await supabase.from('stores').insert({ owner_id: userId, name }).select().single();
  if (error) { console.error('[fetchOrCreateStore]', error); return null; }
  return data as Store;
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

export async function createOrder(o: Omit<DbOrder, 'id' | 'created_at' | 'product'>): Promise<DbOrder | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.from('orders').insert(o).select().single();
  if (error) { console.error('[createOrder]', error); return null; }
  return data as DbOrder;
}

export async function fetchStoreOrders(storeId: string): Promise<DbOrder[]> {
  if (!supabase) return [];
  const { data } = await supabase
    .from('orders')
    .select('*, product:product_id(name, img_url, price)')
    .eq('store_id', storeId)
    .order('created_at', { ascending: false })
    .limit(100);
  return (data as DbOrder[]) ?? [];
}

export async function updateOrderStatus(id: string, status: DbOrder['status']): Promise<void> {
  if (!supabase) return;
  await supabase.from('orders').update({ status }).eq('id', id);
}
