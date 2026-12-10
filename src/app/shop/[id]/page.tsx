import { notFound } from 'next/navigation';
import { products, getProduct, type Product } from '@/lib/catalog';
import ProductDetail from '@/components/product/ProductDetail';
import { createClient } from '@supabase/supabase-js';

export const dynamicParams = true;

export function generateStaticParams() {
  return products.map((p) => ({ id: p.id }));
}

async function fetchDbProduct(id: string): Promise<Product | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  const client = createClient(url, key);
  const { data } = await client.from('products').select('*').eq('id', id).maybeSingle();
  if (!data) return null;
  return {
    id: data.id,
    name: data.name,
    brand: data.name_ko ?? data.name,
    price: data.price,
    orig: data.original_price ?? undefined,
    img: data.img_url ?? 'https://images.unsplash.com/photo-1483985988355-763728e1935b?w=600',
    gallery: data.gallery_urls?.length ? data.gallery_urls : data.img_url ? [data.img_url] : [],
    cat: 'clothing',
    addedAt: data.created_at.slice(0, 10),
    stock: data.stock,
    desc: { mn: data.description ?? '', ko: data.description ?? '', en: data.description ?? '' },
    freeShipping: data.free_shipping,
    storeId: data.store_id,
  };
}

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const product = getProduct(id) ?? await fetchDbProduct(id);
  if (!product) notFound();
  return <ProductDetail product={product} />;
}
