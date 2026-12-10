import type { L } from './i18n';

// Түр (mock) өгөгдөл. Supabase-ийн products / live_sessions / live_products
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
  stock: number;
  freeShipping?: boolean;
  storeId?: string;
};

const u = (id: string, w = 900) => `https://images.unsplash.com/${id}?w=${w}&q=85&auto=format&fit=crop`;

export const products: Product[] = [
  {
    id: '1', name: 'Air Max 270 React', brand: 'Nike', price: 320000, orig: 420000,
    img: u('photo-1542291026-7eec264c27ff'),
    gallery: [u('photo-1542291026-7eec264c27ff', 1400), u('photo-1600185365483-26d7a4cc7519', 1400), u('photo-1595950653106-6c9ebd614d3a', 1400)],
    cat: 'shoes', isLive: true, isNew: true, addedAt: '2026-11-30', stock: 12,
    desc: {
      mn: 'Өдөр тутмын хөнгөн алхалтад зориулсан React хөөсөн ул, Air Max дэр бүхий загвар.',
      ko: '가벼운 데일리 워킹을 위한 React 폼 솔과 Air Max 쿠셔닝.',
      en: 'React foam sole and Air Max cushioning for light, everyday wear.',
    },
    sizes: ['38', '39', '40', '41', '42', '43'],
  },
  {
    id: '2', name: 'Oversized Linen Blazer', brand: 'Zara', price: 180000,
    img: u('photo-1591047139829-d91aecb6caea'),
    gallery: [u('photo-1591047139829-d91aecb6caea', 1400)],
    cat: 'clothing', addedAt: '2026-11-20', stock: 8,
    desc: {
      mn: 'Цэвэр маалингын даавуун, сул эсгүүртэй пиджак. Ажил болон амралтын өдөр аль алинд нь.',
      ko: '100% 린넨 오버사이즈 블레이저. 출근룩과 주말룩 모두 어울립니다.',
      en: 'Pure linen blazer with a relaxed cut, for the office or the weekend.',
    },
    sizes: ['XS', 'S', 'M', 'L'],
  },
  {
    id: '3', name: 'Gold Chain Necklace', brand: 'KBridge Jewelry', price: 95000, orig: 130000,
    img: u('photo-1515562141207-7a88fb7ce338'),
    gallery: [u('photo-1515562141207-7a88fb7ce338', 1400), u('photo-1599643478518-a784e5dc4c8f', 1400)],
    cat: 'accessories', isLive: true, isNew: true, addedAt: '2026-11-26', stock: 20,
    desc: {
      mn: '18К алтаар бүрсэн, нарийн гинжин зүүлт. Бэлгийн хайрцагтай.',
      ko: '18K 골드 도금 체인 목걸이. 선물 박스 포함.',
      en: 'Fine 18K gold-plated chain necklace. Comes gift-boxed.',
    },
  },
  {
    id: '4', name: 'Merino Wool Coat', brand: 'COS', price: 450000,
    img: u('photo-1539533018447-63fcce2678e3'),
    gallery: [u('photo-1539533018447-63fcce2678e3', 1400)],
    cat: 'clothing', isNew: true, addedAt: '2026-11-27', stock: 5,
    desc: {
      mn: '100% мерино ноосон, урт пальто. Монголын өвлийн хүйтэнд дулаан, хөнгөн.',
      ko: '100% 메리노 울 롱코트. 몽골의 추운 겨울에도 따뜻하고 가볍습니다.',
      en: 'Long coat in 100% merino wool — warm yet light for a Mongolian winter.',
    },
    sizes: ['S', 'M', 'L', 'XL'],
  },
  {
    id: '5', name: 'Leather Tote Bag', brand: 'Massimo Dutti', price: 280000, orig: 350000,
    img: u('photo-1548036328-c9fa89d128fa'),
    gallery: [u('photo-1548036328-c9fa89d128fa', 1400), u('photo-1584917865442-de89df76afd3', 1400)],
    cat: 'accessories', isLive: true, addedAt: '2026-11-25', stock: 7,
    desc: {
      mn: 'Жинхэнэ ширэн, өргөн багтаамжтай tote цүнх. Ноутбук багтана.',
      ko: '넉넉한 수납의 천연 가죽 토트백. 노트북 수납 가능.',
      en: 'Roomy genuine leather tote that fits a laptop.',
    },
  },
  {
    id: '6', name: 'Silk Slip Dress', brand: 'Arket', price: 195000,
    img: u('photo-1515372039744-b8f02a3ae446'),
    gallery: [u('photo-1515372039744-b8f02a3ae446', 1400)],
    cat: 'clothing', isLive: true, isNew: true, addedAt: '2026-11-29', stock: 9,
    desc: {
      mn: 'Торгон гялбаатай, нимгэн оосортой урт даашинз.',
      ko: '은은한 광택의 실크 슬립 드레스, 얇은 스트랩.',
      en: 'Silk-sheen slip dress with fine straps.',
    },
    sizes: ['XS', 'S', 'M'],
  },
  {
    id: '7', name: 'Chunky Sole Loafer', brand: 'Mango', price: 165000, orig: 220000,
    img: u('photo-1543163521-1bf539c55dd2'),
    gallery: [u('photo-1543163521-1bf539c55dd2', 1400)],
    cat: 'shoes', addedAt: '2026-11-18', stock: 11,
    desc: {
      mn: 'Зузаан ултай, арьсан лоафер. Сонгодог хэв маяг, орчин үеийн хэлбэр.',
      ko: '청키한 솔의 가죽 로퍼. 클래식한 디자인에 모던한 실루엣.',
      en: 'Leather loafer on a chunky sole — classic style, modern shape.',
    },
    sizes: ['36', '37', '38', '39', '40'],
  },
  {
    id: '8', name: 'Linen Wide Pants', brand: 'Uniqlo', price: 89000,
    img: u('photo-1584370848010-d7fe6bc767ec'),
    gallery: [u('photo-1584370848010-d7fe6bc767ec', 1400)],
    cat: 'clothing', addedAt: '2026-11-15', stock: 30,
    desc: {
      mn: 'Маалинга холимог, өргөн шулуун өмд. Амьсгалдаг, тав тухтай.',
      ko: '린넨 혼방 와이드 팬츠. 통기성이 좋고 편안합니다.',
      en: 'Wide-leg pants in a breathable, comfortable linen blend.',
    },
    sizes: ['S', 'M', 'L', 'XL'],
  },
  {
    id: '9', name: 'Perfume Collection', brand: 'BeautyMN', price: 125000,
    img: u('photo-1588405748880-12d1d2a59f75'),
    gallery: [u('photo-1588405748880-12d1d2a59f75', 1400)],
    cat: 'beauty', isLive: true, isNew: true, addedAt: '2026-11-28', stock: 15,
    desc: {
      mn: 'Цэцэг, модны үнэр холилдсон eau de parfum. 50 мл.',
      ko: '플로럴과 우디 향이 어우러진 오 드 퍼퓸. 50ml.',
      en: 'Eau de parfum blending floral and woody notes. 50 ml.',
    },
  },
  {
    id: '10', name: 'Wool Throw Blanket', brand: 'HomeDecorMN', price: 74000,
    img: u('photo-1578500494198-246f612d3b3d'),
    gallery: [u('photo-1578500494198-246f612d3b3d', 1400)],
    cat: 'home', addedAt: '2026-11-22', stock: 14,
    desc: {
      mn: 'Зөөлөн ноосон нөмрөг, 130×170 см. Буйдан, орны чимэглэлд.',
      ko: '부드러운 울 블랭킷, 130×170cm. 소파와 침대 장식용.',
      en: 'Soft wool throw, 130×170 cm, for sofa or bed.',
    },
  },
  {
    id: '11', name: 'Hydrating Serum', brand: 'BeautyMN', price: 58000, orig: 72000,
    img: u('photo-1620916566398-39f1143ab7be'),
    gallery: [u('photo-1620916566398-39f1143ab7be', 1400)],
    cat: 'beauty', isLive: true, addedAt: '2026-11-24', stock: 25,
    desc: {
      mn: 'Гиалуроны хүчил агуулсан чийгшүүлэгч серум. 30 мл.',
      ko: '히알루론산 함유 수분 세럼. 30ml.',
      en: 'Hydrating serum with hyaluronic acid. 30 ml.',
    },
  },
  {
    id: '12', name: 'Cashmere Knit Scarf', brand: 'KBridge Atelier', price: 135000,
    img: u('photo-1609803384069-19f3e5a70e75'),
    gallery: [u('photo-1609803384069-19f3e5a70e75', 1400)],
    cat: 'accessories', isNew: true, addedAt: '2026-12-01', stock: 18,
    desc: {
      mn: 'Монгол ямааны ноолуураар нэхсэн ороолт.',
      ko: '몽골산 캐시미어로 짠 니트 머플러.',
      en: 'Knit scarf woven from Mongolian goat cashmere.',
    },
  },
];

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
  streamUrl?: string; // IVS playback URL once connected
};

export const lives: LiveSession[] = [
  {
    id: '1', title: { mn: 'Өвлийн коллекц — шинэ ирэлт', ko: '겨울 컬렉션 — 신상품', en: 'Winter collection — new arrivals' }, host: 'FashionHouse',
    hostAvatar: u('photo-1494790108377-be9c29b29330', 120),
    viewers: 1247, img: u('photo-1483985988355-763728e1935b', 1200), status: 'live',
    badge: 'Лайв үнэ', productIds: ['4', '6', '2', '12'], livePrices: { '4': 399000, '6': 169000 },
  },
  {
    id: '2', title: { mn: 'Nike Air — пүүзний өдөр', ko: 'Nike Air — 스니커즈 데이', en: 'Nike Air — sneaker day' }, host: 'SneakersMN',
    hostAvatar: u('photo-1507003211169-0a1dd7228f2d', 120),
    viewers: 892, img: u('photo-1460353581641-37baddab0fa2', 1000), status: 'live',
    productIds: ['1', '7'], livePrices: { '1': 299000 },
  },
  {
    id: '3', title: { mn: 'Арьс арчилгааны дэглэм', ko: '스킨케어 루틴', en: 'The skincare routine' }, host: 'BeautyMN',
    hostAvatar: u('photo-1438761681033-6461ffad8d80', 120),
    viewers: 634, img: u('photo-1522335789203-aabd1fc54bc9', 1000), status: 'live',
    badge: '−20%', productIds: ['11', '9'], livePrices: { '11': 46000, '9': 109000 },
  },
  {
    id: '4', title: { mn: 'Цүнх ба гоёл чимэглэл', ko: '가방 & 주얼리', en: 'Bags & jewelry' }, host: 'LuxuryMN',
    hostAvatar: u('photo-1544005313-94ddf0286df2', 120),
    viewers: 318, img: u('photo-1548036328-c9fa89d128fa', 1000), status: 'live',
    productIds: ['5', '3'], livePrices: { '5': 249000 },
  },
  {
    id: '5', title: { mn: 'Гэрийн чимэглэл — Luxury', ko: '럭셔리 홈 데코', en: 'Luxury home decor' }, host: 'HomeDecorMN',
    hostAvatar: u('photo-1500648767791-00dcc994a43e', 120),
    viewers: 0, img: u('photo-1555041469-a586c61ea9bc', 1000), status: 'upcoming',
    startsAt: '2026-12-03T20:00:00+08:00', productIds: ['10'],
  },
  {
    id: '6', title: { mn: 'Ноолууран цуглуулга', ko: '캐시미어 컬렉션', en: 'The cashmere collection' }, host: 'KBridge Atelier',
    hostAvatar: u('photo-1534528741775-53994a69daeb', 120),
    viewers: 0, img: u('photo-1574201635302-388dd92a4c3f', 1000), status: 'upcoming',
    startsAt: '2026-12-04T19:30:00+08:00', productIds: ['12'],
  },
  {
    id: '7', title: { mn: 'Эрэгтэй загвар — шинэ бараа', ko: '남성 패션 — 신상품', en: 'Menswear — new arrivals' }, host: 'MenStyleMN',
    hostAvatar: u('photo-1506794778202-cad84cf45f1d', 120),
    viewers: 0, img: u('photo-1507679799987-c73779587ccf', 1000), status: 'upcoming',
    startsAt: '2026-12-05T21:00:00+08:00', productIds: ['2', '8'],
  },
  {
    id: '8', title: { mn: 'Үнэртэй усны танилцуулга', ko: '향수 소개', en: 'Fragrance showcase' }, host: 'BeautyMN',
    hostAvatar: u('photo-1438761681033-6461ffad8d80', 120),
    viewers: 2310, img: u('photo-1588405748880-12d1d2a59f75', 1000), status: 'replay',
    productIds: ['9'],
  },
];

export const brands: { name: string; category: L; items: number; img: string; featured?: boolean }[] = [
  { name: 'Nike', category: { mn: 'Гутал, Хувцас', ko: '신발, 의류', en: 'Shoes, Clothing' }, items: 48, img: u('photo-1542291026-7eec264c27ff', 900), featured: true },
  { name: 'KBridge Atelier', category: { mn: 'Ноолуур, Аксессуар', ko: '캐시미어, 액세서리', en: 'Cashmere, Accessories' }, items: 15, img: u('photo-1574201635302-388dd92a4c3f', 900), featured: true },
  { name: 'Zara', category: { mn: 'Хувцас', ko: '의류', en: 'Clothing' }, items: 72, img: u('photo-1483985988355-763728e1935b', 900), featured: true },
  { name: 'COS', category: { mn: 'Хувцас', ko: '의류', en: 'Clothing' }, items: 34, img: u('photo-1539533018447-63fcce2678e3', 600) },
  { name: 'Massimo Dutti', category: { mn: 'Аксессуар, Хувцас', ko: '액세서리, 의류', en: 'Accessories, Clothing' }, items: 29, img: u('photo-1548036328-c9fa89d128fa', 600) },
  { name: 'Arket', category: { mn: 'Хувцас', ko: '의류', en: 'Clothing' }, items: 21, img: u('photo-1515372039744-b8f02a3ae446', 600) },
  { name: 'KBridge Jewelry', category: { mn: 'Аксессуар', ko: '액세서리', en: 'Accessories' }, items: 15, img: u('photo-1515562141207-7a88fb7ce338', 600) },
  { name: 'BeautyMN', category: { mn: 'Гоо сайхан', ko: '뷰티', en: 'Beauty' }, items: 40, img: u('photo-1522335789203-aabd1fc54bc9', 600) },
  { name: 'Mango', category: { mn: 'Гутал, Хувцас', ko: '신발, 의류', en: 'Shoes, Clothing' }, items: 37, img: u('photo-1543163521-1bf539c55dd2', 600) },
  { name: 'Uniqlo', category: { mn: 'Хувцас', ko: '의류', en: 'Clothing' }, items: 55, img: u('photo-1584370848010-d7fe6bc767ec', 600) },
  { name: 'HomeDecorMN', category: { mn: 'Гэр ахуй', ko: '홈', en: 'Home' }, items: 22, img: u('photo-1555041469-a586c61ea9bc', 600) },
];

export const getProduct = (id: string) => products.find((p) => p.id === id);
export const getLive = (id: string) => lives.find((l) => l.id === id);
export const liveFor = (productId: string) =>
  lives.find((l) => l.status === 'live' && l.productIds.includes(productId));

export function fmtPrice(n: number) {
  return `${n.toLocaleString('en-US').replace(/,/g, ' ')}₮`;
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
