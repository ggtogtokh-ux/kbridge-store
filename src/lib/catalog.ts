import type { L } from './i18n';

// Хиймэл (mock) бараа/лайв/брэнд устгагдсан — бүх өгөгдөл Supabase-аас ирнэ.
// (хуучин тайлбар:) Supabase-ийн products / live_sessions / live_products
// хүснэгт рүү шилжүүлэхэд талбарууд нь supabase_schema.sql-тэй тохирно.

export type Category = 'shoes' | 'clothing' | 'accessories' | 'beauty' | 'home';

export const categories: { key: Category | 'all'; label: L }[] = [
  { key: 'all', label: { mn: 'Бүгд', ko: '전체', en: 'All' } },
  { key: 'clothing', label: { mn: 'Хувцас', ko: '의류', en: 'Clothing' } },
  { key: 'shoes', label: { mn: 'Гутал', ko: '신발', en: 'Shoes' } },
  { key: 'accessories', label: { mn: 'Аксессуар', ko: '액세서리', en: 'Accessories' } },
  { key: 'beauty', label: { mn: 'Гоо сайхан', ko: '뷰티', en: 'Beauty' } },
  { key: 'home', label: { mn: 'Гэр ахуй', ko: '홈', en: 'Home' } },
];

export type Product = {
  id: string;
  name: string;
  brand: string;
  price: number;
  orig?: number;
  img: string;
  gallery: string[];
  cat: Category;
  isLive?: boolean;
  isNew?: boolean;
  addedAt: string;
  desc: L;
  sizes?: string[];
  colors?: string[];
  stock: number;
  freeShipping?: boolean;
  keywords?: string; // lower-case search text
  storeId?: string;
};


export const products: Product[] = [];

export type LiveStatus = 'live' | 'upcoming' | 'replay';

export type LiveSession = {
  id: string;
  title: L;
  host: string;
  hostAvatar: string;
  viewers: number;
  img: string;
  status: LiveStatus;
  startsAt?: string; // ISO, for upcoming
  badge?: string;
  productIds: string[];
  livePrices?: Record<string, number>; // live_products.live_price
  streamUrl?: string; // WHEP / HLS / YouTube URL
  storeId?: string;  // host store (for follow)
  hasReplay?: boolean; // ended live with a saved recording that is public
};

export const lives: LiveSession[] = [];

export const brands: { name: string; category: L; items: number; img: string; featured?: boolean }[] = [];

export const getProduct = (id: string) => products.find((p) => p.id === id);
export const getLive = (id: string) => lives.find((l) => l.id === id);
export const liveFor = (productId: string) =>
  lives.find((l) => l.status === 'live' && l.productIds.includes(productId));

export function fmtPrice(n: number) {
  return `${n.toLocaleString('en-US').replace(/,/g, '\u00a0')}₮`;
}

export function fmtViewers(n: number) {
  return n >= 1000 ? `${(n / 1000).toFixed(1)}K` : String(n);
}

export function fmtSchedule(iso: string, weekdays: string[]) {
  // Fixed to Ulaanbaatar time so server and client render identically.
  const d = new Date(new Date(iso).getTime() + 8 * 3600 * 1000);
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return {
    day: `${d.getUTCMonth() + 1}/${d.getUTCDate()}`,
    weekday: weekdays[d.getUTCDay()],
    time: `${hh}:${mm}`,
  };
}
