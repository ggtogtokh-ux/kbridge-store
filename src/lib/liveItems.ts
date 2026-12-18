import { getProduct, type Product } from '@/lib/catalog';
import { fetchProductsByIds } from '@/lib/db';
import { dbToProduct } from '@/lib/productUtils';

/** Resolve a live session's product ids (catalog demo ids + database ids) into products. */
export async function loadLiveItems(ids: string[]): Promise<Product[]> {
  const catalogItems = ids.map(getProduct).filter((p): p is Product => Boolean(p));
  const catalogIds = new Set(catalogItems.map((p) => p.id));
  const dbIds = ids.filter((i) => !catalogIds.has(i));
  const dbProds = dbIds.length ? await fetchProductsByIds(dbIds) : [];
  return [...catalogItems, ...dbProds.map((p) => dbToProduct(p))];
}
