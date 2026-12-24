import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { products, getProduct } from '@/lib/catalog';
import ProductDetail from '@/components/product/ProductDetail';
import { dbToProduct, type DbProductLike } from '@/lib/productUtils';
import { createClient } from '@supabase/supabase-js';
import { fmtMnt, clip, publicDb, SITE_URL } from '@/lib/serverDb';

export const dynamicParams = true;

export function generateStaticParams() {
  return products.map((p) => ({ id: p.id }));
}

async function fetchDbProduct(id: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  const client = createClient(url, key);
  const { data } = await client.from('products').select('*, stores(name)').eq('id', id).maybeSingle();
  if (!data) return null;
  const row = data as unknown as DbProductLike & { stores?: { name: string } | null };
  return dbToProduct({ ...row, store_name: row.stores?.name });
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const product = getProduct(id) ?? await fetchDbProduct(id);
  if (!product) return {};
  const price = fmtMnt(product.price) + (product.orig && product.orig > product.price ? ` (${fmtMnt(product.orig)}-с хямдарсан)` : '');
  const desc = clip(`${price} · ${product.desc?.mn || product.desc?.en || product.brand}`, 160);
  return {
    title: `${product.name} — KBridge.Store`,
    description: desc,
    alternates: { canonical: `/shop/${id}` },
    openGraph: {
      type: 'website',
      url: `/shop/${id}`,
      title: `${product.name} · ${fmtMnt(product.price)}`,
      description: desc,
      images: product.img ? [{ url: product.img, alt: product.name }] : undefined,
    },
    twitter: { card: 'summary_large_image', title: product.name, description: desc, images: product.img ? [product.img] : undefined },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const product = getProduct(id) ?? await fetchDbProduct(id);
  if (!product) notFound();
  // price, stock and stars for Google's search results
  const { data: rs } = (await publicDb()?.from('product_reviews').select('rating').eq('product_id', id).limit(1000)) ?? { data: null };
  const ld = {
    '@context': 'https://schema.org', '@type': 'Product', name: product.name, image: product.gallery.slice(0, 5),
    description: product.desc?.mn || product.name, brand: { '@type': 'Brand', name: product.brand },
    offers: {
      '@type': 'Offer', url: `${SITE_URL}/shop/${id}`, priceCurrency: 'MNT', price: product.price,
      availability: `https://schema.org/${product.stock > 0 ? 'InStock' : 'OutOfStock'}`,
    },
    ...(rs?.length ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: (rs.reduce((t, r) => t + r.rating, 0) / rs.length).toFixed(1), reviewCount: rs.length } } : {}),
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
      <ProductDetail product={product} />
    </>
  );
}
