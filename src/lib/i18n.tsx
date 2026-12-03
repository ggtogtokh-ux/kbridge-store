'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';

export type Lang = 'mn' | 'ko' | 'en';
export const LANGS: { key: Lang; short: string; label: string }[] = [
  { key: 'mn', short: 'MN', label: 'Монгол' },
  { key: 'ko', short: 'KO', label: '한국어' },
  { key: 'en', short: 'EN', label: 'English' },
];

/** A piece of content written in all three languages. */
export type L = Record<Lang, string>;

const mn = {
  nav: { live: 'Лайв', new: 'Шинэ ирэлт', shop: 'Бараа', brands: 'Брэнд', cart: 'Сагс', search: 'Хайх', account: 'Бүртгэл', menu: 'Цэс', home: 'KBridge.Store нүүр', language: 'Хэл' },
  bar: { shipping: 'Монгол даяар хүргэлт', live: 'Лайв үзэгчдэд онцгой үнэ' },
  cart: {
    title: 'Таны сагс', close: 'Хаах', empty: 'Сагс хоосон байна', emptySub: 'Лайв нэвтрүүлгээс эсвэл дэлгүүрээс бараагаа сонгоорой.',
    watchLive: 'Лайв үзэх', size: 'Хэмжээ', livePrice: 'Лайв үнэ', remove: 'Устгах', total: 'Нийт дүн',
    shippingNote: 'Хүргэлтийн төлбөрийг дараагийн алхамд тооцно.', checkout: 'Захиалга баталгаажуулах', minus: 'Хасах', plus: 'Нэмэх',
  },
  footer: {
    tagline: 'Үзэж, мэдэрч, шууд захиалах — лайв худалдааны шинэ хэлбэр.',
    email: 'И-мэйл хаяг', subscribe: 'Бүртгүүлэх', subscribeNote: 'Лайвын хуваарь, онцгой саналыг хамгийн түрүүнд.',
    shop: 'Дэлгүүр', newArrivals: 'Шинэ ирэлт', allProducts: 'Бүх бараа', brands: 'Брэндүүд',
    live: 'Лайв', liveNow: 'Одоо лайв', schedule: 'Хуваарь', replay: 'Дахин үзэх',
    help: 'Тусламж', orderStatus: 'Захиалга шалгах', shippingReturns: 'Хүргэлт ба буцаалт', contact: 'Холбоо барих', becomeSeller: 'Нийлүүлэгч болох',
    privacy: 'Нууцлал', terms: 'Үйлчилгээний нөхцөл',
  },
  hero: {
    liveCount: (n: number) => `Яг одоо ${n} лайв явагдаж байна`,
    l1: 'Үзээд,', l2: 'мэдэрч,', l3: 'шууд захиал.',
    sub: 'Сонгомол брэндүүдийн бараагаа худалдагчаас нь шууд нэвтрүүлгээр харж, асуултаа чатаар асуугаад, зөвхөн лайвын үеэр хүчинтэй үнээр нэг товшилтоор захиалаарай.',
    join: 'Лайвд нэгдэх', collection: 'Цуглуулга үзэх',
    stats: [['Сонгомол', 'брэнд'], ['Лайв', 'үеийн үнэ'], ['24 цаг', 'хүргэлт УБ']] as [string, string][],
    watching: (n: string) => `${n} үзэж байна`, nowPresenting: 'Одоо танилцуулж байна', buy: 'Авах',
  },
  liveSection: { eyebrow: 'Шууд нэвтрүүлэг', titleA: 'Одоо ', titleEm: 'лайвд', viewAll: 'Бүгдийг үзэх', upcoming: 'Удахгүй', schedule: 'Лайвын хуваарь', remind: 'Сануулах' },
  picks: { eyebrow: 'Сонгомол', titleA: 'Энэ долоо хоногийн ', titleEm: 'шилдэг', link: 'Дэлгүүр үзэх' },
  how: {
    eyebrow: 'Лайв худалдаа', titleA: 'Дэлгүүрт очсон мэт,', titleEm: 'гэрээсээ.',
    steps: [
      ['Лайвд нэгд', 'Худалдагч бараагаа шууд харуулж, материал, хэмжээ, өмсгөлийг нь тайлбарлана.'],
      ['Асуу', 'Чатаар асуултаа бичээд, худалдагчаас тэр дор нь хариу ав.'],
      ['Лайв үнээр ав', 'Дэлгэцэн дээр гарч буй бараагаа нэг товшилтоор сагсална. Лайвын үнэ зөвхөн нэвтрүүлгийн үеэр хүчинтэй.'],
    ] as [string, string][],
  },
  banner: {
    view: 'Үзэх',
    cats: [['Хувцас', 'Улирлын цуглуулга'], ['Аксессуар', 'Цүнх · Гоёл'], ['Гоо сайхан', 'Арчилгаа · Үнэртэн']] as [string, string][],
  },
  card: { inLive: 'Лайвд', isNew: 'Шинэ', add: 'Сагсанд нэмэх', replay: 'Дахин үзэх', presents: (n: number) => `${n} бараа танилцуулна` },
  shop: {
    eyebrow: 'Дэлгүүр', title: 'Бүх цуглуулга', search: 'Бараа, брэнд хайх', onlyLive: 'Лайвд байгаа',
    sortNew: 'Шинэ эхэндээ', sortAsc: 'Үнэ: багаас', sortDesc: 'Үнэ: ихээс',
    count: (n: number) => `${n} бараа`, clear: 'Шүүлтүүр арилгах', empty: 'Тохирох бараа олдсонгүй.',
  },
  pdp: {
    desc: 'Тайлбар', shipping: 'Хүргэлт', returns: 'Буцаалт',
    shippingText: 'Улаанбаатар хотод 24 цагийн дотор, орон нутагт 2–4 хоногт хүргэнэ. 200 000₮-өөс дээш захиалгад хүргэлт үнэгүй.',
    returnsText: 'Хүлээн авснаас хойш 7 хоногийн дотор шошго, сав баглаа бүрэн тохиолдолд буцаах боломжтой.',
    liveNow: 'Одоо лайвд', watching: (n: string) => `${n} үзэж байна`, livePriceNote: 'Лайвын үнэ нэвтрүүлэг дуустал хүчинтэй.',
    size: 'Хэмжээ', sizeChart: 'Хэмжээний хүснэгт', add: 'Сагсанд нэмэх',
    lowStock: (n: number) => `Үлдэгдэл цөөн — ${n} ширхэг`, inStock: 'Бэлэн байгаа', related: 'Танд таалагдаж магадгүй',
  },
  livePage: {
    count: (n: number) => `${n} нэвтрүүлэг явагдаж байна`, titleA: 'Шууд ', titleEm: 'нэвтрүүлэг',
    scheduleEyebrow: 'Хуваарь', upcoming: 'Удахгүй эхлэх', remindMe: 'Сануулга авах', items: (n: number) => `${n} бараа`,
    past: 'Өнгөрсөн', replay: 'Дахин үзэх',
  },
  room: {
    all: 'Бүх лайв', follow: '+ Дагах', startsAt: 'Эхлэх цаг', reminderOn: 'Сануулга идэвхжсэн', remindMe: 'Сануулга авах',
    play: 'Тоглуулах', justOrdered: (who: string) => `${who} саяхан захиаллаа`, like: 'Таалагдлаа', share: 'Хуваалцах', sound: 'Дуу',
    nowPresenting: 'Одоо танилцуулж байна', inThisLive: 'Энэ нэвтрүүлэгт', buy: 'Авах',
    priceEnds: 'Лайв үнэ дуусахад', priceNote: 'Нэвтрүүлгийн үеэр л хүчинтэй онцгой үнэ',
    buyLive: 'Лайв үнээр авах', add: 'Сагсанд нэмэх', stock: (n: number) => `Үлдэгдэл: ${n} ширхэг`, inStock: 'Бэлэн байгаа',
    shelf: 'Энэ нэвтрүүлгийн бараа', addShort: 'Сагслах', now: '● Одоо', others: 'Бусад лайв',
    chat: 'Чат', people: (n: string) => `${n} хүн`, ask: 'Асуултаа бичээрэй…', chatClosed: 'Нэвтрүүлэг эхэлмэгц чат нээгдэнэ', send: 'Илгээх',
    you: 'Та', ordered: (item: string) => `${item} захиаллаа`, welcome: 'Тавтай морил! Асуултаа чатаар бичээрэй.',
  },
  newPage: { eyebrow: 'Шинэ ирэлт · Өвөл 2026', titleA: 'Энэ долоо хоногт ', titleEm: 'ирсэн' },
  brandsPage: {
    eyebrow: 'Нийлүүлэгчид', title: 'Брэндүүд', items: (n: number) => `${n} бараа`, az: 'А — Я',
    sellerEyebrow: 'Нийлүүлэгч болох', sellerA: 'Брэндээ лайвын ', sellerEm: 'тайзан', sellerB: ' дээр гарга.',
    sellerSub: 'Бид студи, хөтлөгч, хүргэлтийн шийдлийг нэг дор санал болгоно. Та зөвхөн бараагаа бэлдээрэй.', apply: 'Өргөдөл гаргах',
  },
  weekdays: ['Ням', 'Даваа', 'Мягмар', 'Лхагва', 'Пүрэв', 'Баасан', 'Бямба'],
};

export type Dict = typeof mn;

const ko: Dict = {
  nav: { live: '라이브', new: '신상품', shop: '쇼핑', brands: '브랜드', cart: '장바구니', search: '검색', account: '내 계정', menu: '메뉴', home: 'KBridge.Store 홈', language: '언어' },
  bar: { shipping: '몽골 전역 배송', live: '라이브 시청자 전용 특가' },
  cart: {
    title: '장바구니', close: '닫기', empty: '장바구니가 비어 있습니다', emptySub: '라이브 방송이나 쇼핑 페이지에서 상품을 담아 보세요.',
    watchLive: '라이브 보기', size: '사이즈', livePrice: '라이브 특가', remove: '삭제', total: '합계',
    shippingNote: '배송비는 다음 단계에서 계산됩니다.', checkout: '주문하기', minus: '빼기', plus: '더하기',
  },
  footer: {
    tagline: '보고, 느끼고, 바로 주문하는 — 새로운 라이브 쇼핑.',
    email: '이메일 주소', subscribe: '구독하기', subscribeNote: '라이브 일정과 특별 혜택을 가장 먼저 받아보세요.',
    shop: '쇼핑', newArrivals: '신상품', allProducts: '전체 상품', brands: '브랜드',
    live: '라이브', liveNow: '지금 라이브', schedule: '편성표', replay: '다시 보기',
    help: '고객센터', orderStatus: '주문 조회', shippingReturns: '배송 및 반품', contact: '문의하기', becomeSeller: '입점 신청',
    privacy: '개인정보처리방침', terms: '이용약관',
  },
  hero: {
    liveCount: (n) => `지금 ${n}개의 라이브 방송 중`,
    l1: '보고,', l2: '느끼고,', l3: '바로 주문하세요.',
    sub: '엄선된 브랜드의 상품을 판매자의 라이브 방송으로 직접 확인하고, 채팅으로 궁금한 점을 물어본 뒤, 방송 중에만 적용되는 특가로 한 번에 주문하세요.',
    join: '라이브 참여하기', collection: '컬렉션 보기',
    stats: [['엄선된', '브랜드'], ['라이브', '한정 특가'], ['24시간', '울란바토르 배송']],
    watching: (n) => `${n}명 시청 중`, nowPresenting: '지금 소개 중', buy: '구매',
  },
  liveSection: { eyebrow: '라이브 방송', titleA: '지금 ', titleEm: '라이브 중', viewAll: '전체 보기', upcoming: '예정', schedule: '라이브 편성표', remind: '알림 받기' },
  picks: { eyebrow: '에디터 추천', titleA: '이번 주의 ', titleEm: '베스트', link: '쇼핑하기' },
  how: {
    eyebrow: '라이브 쇼핑', titleA: '매장에 온 것처럼,', titleEm: '집에서.',
    steps: [
      ['라이브 참여', '판매자가 상품을 직접 보여주며 소재, 사이즈, 착용감을 설명합니다.'],
      ['질문하기', '채팅으로 질문하면 판매자가 바로 답해 드립니다.'],
      ['라이브 특가로 구매', '화면에 소개되는 상품을 한 번에 담으세요. 라이브 특가는 방송 중에만 적용됩니다.'],
    ],
  },
  banner: {
    view: '보기',
    cats: [['의류', '시즌 컬렉션'], ['액세서리', '가방 · 주얼리'], ['뷰티', '스킨케어 · 향수']],
  },
  card: { inLive: '라이브 중', isNew: 'NEW', add: '장바구니 담기', replay: '다시 보기', presents: (n) => `상품 ${n}개 소개` },
  shop: {
    eyebrow: '쇼핑', title: '전체 컬렉션', search: '상품, 브랜드 검색', onlyLive: '라이브 중인 상품',
    sortNew: '최신순', sortAsc: '낮은 가격순', sortDesc: '높은 가격순',
    count: (n) => `상품 ${n}개`, clear: '필터 초기화', empty: '조건에 맞는 상품이 없습니다.',
  },
  pdp: {
    desc: '상품 설명', shipping: '배송', returns: '반품',
    shippingText: '울란바토르는 24시간 이내, 지방은 2–4일 내 배송됩니다. 200,000₮ 이상 주문 시 무료 배송.',
    returnsText: '수령 후 7일 이내, 택과 포장이 온전한 경우 반품 가능합니다.',
    liveNow: '지금 라이브 중', watching: (n) => `${n}명 시청 중`, livePriceNote: '라이브 특가는 방송 종료 시까지 적용됩니다.',
    size: '사이즈', sizeChart: '사이즈 가이드', add: '장바구니 담기',
    lowStock: (n) => `품절 임박 — ${n}개 남음`, inStock: '구매 가능', related: '함께 보면 좋은 상품',
  },
  livePage: {
    count: (n) => `${n}개 방송 진행 중`, titleA: '라이브 ', titleEm: '방송',
    scheduleEyebrow: '편성표', upcoming: '방송 예정', remindMe: '알림 받기', items: (n) => `상품 ${n}개`,
    past: '지난 방송', replay: '다시 보기',
  },
  room: {
    all: '전체 라이브', follow: '+ 팔로우', startsAt: '방송 시작', reminderOn: '알림 설정됨', remindMe: '알림 받기',
    play: '재생', justOrdered: (who) => `${who}님이 방금 주문했어요`, like: '좋아요', share: '공유', sound: '소리',
    nowPresenting: '지금 소개 중', inThisLive: '이 방송의 상품', buy: '구매',
    priceEnds: '라이브 특가 종료까지', priceNote: '방송 중에만 적용되는 특별 가격',
    buyLive: '라이브 특가로 구매', add: '장바구니 담기', stock: (n) => `재고: ${n}개`, inStock: '구매 가능',
    shelf: '이 방송의 상품', addShort: '담기', now: '● 지금', others: '다른 라이브',
    chat: '채팅', people: (n) => `${n}명`, ask: '질문을 남겨 주세요…', chatClosed: '방송이 시작되면 채팅이 열립니다', send: '보내기',
    you: '나', ordered: (item) => `${item} 주문 완료`, welcome: '환영합니다! 궁금한 점은 채팅으로 남겨 주세요.',
  },
  newPage: { eyebrow: '신상품 · 2026 겨울', titleA: '이번 주 ', titleEm: '입고' },
  brandsPage: {
    eyebrow: '입점 브랜드', title: '브랜드', items: (n) => `상품 ${n}개`, az: 'A — Z',
    sellerEyebrow: '입점 신청', sellerA: '당신의 브랜드를 라이브 ', sellerEm: '무대', sellerB: '에 올리세요.',
    sellerSub: '스튜디오, 쇼호스트, 배송까지 한 번에 지원합니다. 상품만 준비하세요.', apply: '신청하기',
  },
  weekdays: ['일', '월', '화', '수', '목', '금', '토'],
};

const en: Dict = {
  nav: { live: 'Live', new: 'New in', shop: 'Shop', brands: 'Brands', cart: 'Bag', search: 'Search', account: 'Account', menu: 'Menu', home: 'KBridge.Store home', language: 'Language' },
  bar: { shipping: 'Delivery across Mongolia', live: 'Exclusive prices for live viewers' },
  cart: {
    title: 'Your bag', close: 'Close', empty: 'Your bag is empty', emptySub: 'Pick something from a live show or from the shop.',
    watchLive: 'Watch live', size: 'Size', livePrice: 'Live price', remove: 'Remove', total: 'Total',
    shippingNote: 'Shipping is calculated at the next step.', checkout: 'Checkout', minus: 'Decrease', plus: 'Increase',
  },
  footer: {
    tagline: 'Watch, feel, order instantly — a new way to shop live.',
    email: 'Email address', subscribe: 'Subscribe', subscribeNote: 'Be first to hear about live shows and private offers.',
    shop: 'Shop', newArrivals: 'New in', allProducts: 'All products', brands: 'Brands',
    live: 'Live', liveNow: 'Live now', schedule: 'Schedule', replay: 'Replays',
    help: 'Help', orderStatus: 'Track order', shippingReturns: 'Shipping & returns', contact: 'Contact', becomeSeller: 'Sell with us',
    privacy: 'Privacy', terms: 'Terms of service',
  },
  hero: {
    liveCount: (n) => `${n} shows live right now`,
    l1: 'Watch,', l2: 'feel,', l3: 'order instantly.',
    sub: 'See curated brands presented live by the people who sell them, ask anything in the chat, and order in one tap at prices that only exist while the show is on.',
    join: 'Join the live', collection: 'View collection',
    stats: [['Curated', 'brands'], ['Live-only', 'prices'], ['24h', 'delivery in UB']],
    watching: (n) => `${n} watching`, nowPresenting: 'Now presenting', buy: 'Buy',
  },
  liveSection: { eyebrow: 'Live shows', titleA: 'On air ', titleEm: 'now', viewAll: 'View all', upcoming: 'Coming up', schedule: 'Live schedule', remind: 'Remind me' },
  picks: { eyebrow: 'Edit', titleA: 'The week’s ', titleEm: 'finest', link: 'Shop all' },
  how: {
    eyebrow: 'Live shopping', titleA: 'Like being in store,', titleEm: 'from home.',
    steps: [
      ['Join the live', 'Sellers show each piece on camera and talk you through fabric, sizing and fit.'],
      ['Ask', 'Type your question in the chat and get an answer on the spot.'],
      ['Buy at live price', 'Add what’s on screen in one tap. Live prices apply only while the show is running.'],
    ],
  },
  banner: {
    view: 'Explore',
    cats: [['Clothing', 'Seasonal collection'], ['Accessories', 'Bags · Jewelry'], ['Beauty', 'Skincare · Fragrance']],
  },
  card: { inLive: 'Live', isNew: 'New', add: 'Add to bag', replay: 'Replay', presents: (n) => `${n} products featured` },
  shop: {
    eyebrow: 'Shop', title: 'The collection', search: 'Search products or brands', onlyLive: 'On live now',
    sortNew: 'Newest', sortAsc: 'Price: low to high', sortDesc: 'Price: high to low',
    count: (n) => `${n} products`, clear: 'Clear filters', empty: 'No products match.',
  },
  pdp: {
    desc: 'Description', shipping: 'Shipping', returns: 'Returns',
    shippingText: 'Delivered within 24 hours in Ulaanbaatar and in 2–4 days elsewhere in Mongolia. Free shipping on orders over 200,000₮.',
    returnsText: 'Returns accepted within 7 days of delivery with tags and packaging intact.',
    liveNow: 'Live now', watching: (n) => `${n} watching`, livePriceNote: 'Live price applies until the show ends.',
    size: 'Size', sizeChart: 'Size guide', add: 'Add to bag',
    lowStock: (n) => `Only ${n} left`, inStock: 'In stock', related: 'You may also like',
  },
  livePage: {
    count: (n) => `${n} shows on air`, titleA: 'Live ', titleEm: 'shows',
    scheduleEyebrow: 'Schedule', upcoming: 'Coming up', remindMe: 'Remind me', items: (n) => `${n} products`,
    past: 'Past shows', replay: 'Replays',
  },
  room: {
    all: 'All shows', follow: '+ Follow', startsAt: 'Starts at', reminderOn: 'Reminder set', remindMe: 'Remind me',
    play: 'Play', justOrdered: (who) => `${who} just ordered`, like: 'Like', share: 'Share', sound: 'Sound',
    nowPresenting: 'Now presenting', inThisLive: 'In this show', buy: 'Buy',
    priceEnds: 'Live price ends in', priceNote: 'A special price valid only during the show',
    buyLive: 'Buy at live price', add: 'Add to bag', stock: (n) => `${n} left`, inStock: 'In stock',
    shelf: 'Products in this show', addShort: 'Add', now: '● Now', others: 'Other shows',
    chat: 'Chat', people: (n) => `${n} people`, ask: 'Ask a question…', chatClosed: 'Chat opens when the show starts', send: 'Send',
    you: 'You', ordered: (item) => `ordered ${item}`, welcome: 'Welcome! Drop your questions in the chat.',
  },
  newPage: { eyebrow: 'New in · Winter 2026', titleA: 'Arrived ', titleEm: 'this week' },
  brandsPage: {
    eyebrow: 'Our brands', title: 'Brands', items: (n) => `${n} products`, az: 'A — Z',
    sellerEyebrow: 'Sell with us', sellerA: 'Put your brand on the live ', sellerEm: 'stage', sellerB: '.',
    sellerSub: 'Studio, hosts and delivery — we handle all of it. You just bring the product.', apply: 'Apply',
  },
  weekdays: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
};

const DICTS: Record<Lang, Dict> = { mn, ko, en };
const STORAGE_KEY = 'kbridge-lang';

type Ctx = { lang: Lang; setLang: (l: Lang) => void; d: Dict; pick: (v: L | string) => string };
const LangCtx = createContext<Ctx | null>(null);

export function LangProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>('mn');

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) as Lang | null;
      if (saved && saved in DICTS) setLangState(saved);
    } catch {}
  }, []);

  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try { localStorage.setItem(STORAGE_KEY, l); } catch {}
  }, []);

  const pick = useCallback((v: L | string) => (typeof v === 'string' ? v : v[lang] ?? v.mn), [lang]);

  return <LangCtx.Provider value={{ lang, setLang, d: DICTS[lang], pick }}>{children}</LangCtx.Provider>;
}

export function useI18n() {
  const c = useContext(LangCtx);
  if (!c) throw new Error('useI18n must be used inside LangProvider');
  return c;
}
