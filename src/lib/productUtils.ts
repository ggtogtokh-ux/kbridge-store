import type { Product, Category } from './catalog';

export const CAT_MAP: Record<string, Category> = {
  хувцас: 'clothing', clothing: 'clothing', Хувцас: 'clothing', '의류': 'clothing',
  гутал: 'shoes', shoes: 'shoes', Гутал: 'shoes', '신발': 'shoes',
  аксессуар: 'accessories', accessories: 'accessories', Аксессуар: 'accessories', '액세서리': 'accessories',
  'гоо сайхан': 'beauty', beauty: 'beauty', 'Гоо сайхан': 'beauty', '뷰티': 'beauty',
  'гэр ахуй': 'home', home: 'home', 'Гэр ахуй': 'home', '홈': 'home',
};

export interface DbProductLike {
  id: string; store_id: string; name: string; name_ko: string | null;
  category: string | null; price: number; original_price: number | null;
  stock: number; img_url: string | null; gallery_urls: string[] | null;
  description: string | null; free_shipping: boolean; created_at: string;
  sizes?: string[] | null; colors?: string[] | null;
}

const FALLBACK_IMG = 'https://images.unsplash.com/photo-1483985988355-763728e1935b?w=600';

export function dbToProduct(p: DbProductLike, extra?: Partial<Product>): Product {
  const rawCat = p.category ?? '';
  const img = p.img_url ?? FALLBACK_IMG;
  return {
    id: p.id, name: p.name, brand: p.name_ko ?? p.name,
    price: p.price, orig: p.original_price ?? undefined,
    img, gallery: p.gallery_urls?.length ? p.gallery_urls : [img],
    cat: CAT_MAP[rawCat] ?? CAT_MAP[rawCat.toLowerCase()] ?? 'clothing',
    addedAt: p.created_at.slice(0, 10), stock: p.stock,
    desc: { mn: p.description ?? '', ko: p.description ?? '', en: p.description ?? '' },
    freeShipping: p.free_shipping, storeId: p.store_id,
    sizes: p.sizes?.length ? p.sizes : undefined, colors: p.colors?.length ? p.colors : undefined,
    ...extra,
  };
}
