import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { products, getProduct } from '@/lib/catalog';
import ProductDetail from '@/components/product/ProductDetail';
import { dbToProduct } from '@/lib/productUtils';
import { createClient } from '@supabase/supabase-js';
import { fmtMnt, clip } from '@/lib/serverDb';

export const dynamicParams = true;

export function generateStaticParams() {
  return products.map((p) => ({ id: p.id }));
}

async function fetchDbProduct(id: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  const client = createClient(url, key);
  const { data } = await client.from('products').select('*').eq('id', id).maybeSingle();
  return data ? dbToProduct(data) : null;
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
  return <ProductDetail product={product} />;
}
