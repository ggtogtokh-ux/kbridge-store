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
    formTitle: 'Захиалгын мэдээлэл', orderConfirmed: 'Захиалга баталгаажлаа',
    formName: 'Нэр', formPhone: 'Утасны дугаар', formAddress: 'Хүргэлтийн хаяг',
    namePlaceholder: 'Овог Нэр', phonePlaceholder: '99001234', addressPlaceholder: 'Дүүрэг, хороо, байр...',
    confirmOrder: 'Захиалга баталгаажуулах', orderSent: 'Захиалга илгээгдлээ',
    orderSentSub: 'Таны захиалгыг хүлээн авлаа. Удахгүй холбогдох болно.',
    loginRequired: 'Захиалга өгөхийн тулд эхлээд нэвтэрнэ үү', loginBtn: 'Нэвтрэх',
    orderError: 'Захиалга илгээхэд алдаа гарлаа. Дахин оролдоно уу.',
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
    liveProducts: (n: number) => `Лайвын бараа · ${n}`, backToList: 'Жагсаалт руу',
    freeShipping: 'Үнэгүй хүргэлт', buyNow: 'Худалдаж авах', placeOrder: 'Захиалах',
    formName: 'Нэр', formPhone: 'Утасны дугаар', formAddress: 'Хүргэлтийн хаяг',
    namePlaceholder: 'Овог Нэр', phonePlaceholder: '99001234', addressPlaceholder: 'Дүүрэг, хороо, байр...',
    confirmOrder: 'Захиалга баталгаажуулах', orderSent: 'Захиалга илгээгдлээ',
    orderSentSub: 'Захиалга хүлээн авлаа. Удахгүй холбогдох болно.',
    loginRequired: 'Захиалга өгөхийн тулд эхлээд нэвтэрнэ үү', loginBtn: 'Нэвтрэх',
  },
  newPage: { eyebrow: 'Шинэ ирэлт · Өвөл 2026', titleA: 'Энэ долоо хоногт ', titleEm: 'ирсэн' },
  brandsPage: {
    eyebrow: 'Нийлүүлэгчид', title: 'Брэндүүд', items: (n: number) => `${n} бараа`, az: 'А — Я',
    sellerEyebrow: 'Нийлүүлэгч болох', sellerA: 'Брэндээ лайвын ', sellerEm: 'тайзан', sellerB: ' дээр гарга.',
    sellerSub: 'Бид студи, хөтлөгч, хүргэлтийн шийдлийг нэг дор санал болгоно. Та зөвхөн бараагаа бэлдээрэй.', apply: 'Өргөдөл гаргах',
  },
  weekdays: ['Ням', 'Даваа', 'Мягмар', 'Лхагва', 'Пүрэв', 'Баасан', 'Бямба'],
  dashboard: {
    sellerLabel: 'Борлуулагчийн самбар',
    tabs: { overview: 'Тойм', stores: 'Дэлгүүрүүд', products: 'Бараа', live: 'Лайв', orders: 'Захиалга' },
    addStore: 'Дэлгүүр нэмэх', startLive: 'Лайв эхлүүлэх', addProduct: 'Бараа нэмэх', add: 'Нэмэх',
    storesTitle: 'Дэлгүүрийн дүн', productsTitle: 'Эрэлттэй бараанууд',
    storeCount: (n: number) => `${n} дэлгүүр`,
    productCount: (n: number) => `${n} бараа`,
    liveCount: (n: number) => `${n} нэвтрүүлэг`,
    ordersCount: (n: number) => `${n} захиалга`,
    storeProducts: 'бараа', storeOrders: 'захиалга', storeRevenue: 'Орлого',
    revenue: 'орлого', sold: (n: number) => `${n} зарагдсан`, stock: (n: number) => `үлдэгдэл ${n}`,
    addLive: 'Лайв нэмэх', myLives: 'Миний лайвууд',
    noTitle: 'Гарчиггүй лайв', noStreamUrl: 'Stream URL байхгүй — /live хуудсанд харагдахгүй',
    endLive: 'Дуусгах', endConfirm: 'Лайвыг дуусгах уу?',
    deleteConfirm: 'Энэ лайвыг устгах уу?', addUrl: 'URL нэмэх', urlSaved: 'Хадгалагдлаа',
    allStores: 'Бүх дэлгүүр',
    orderStatus: { pending: 'Хүлээгдэж байна', confirmed: 'Баталгаажсан', shipping: 'Хүргэгдэж байна', delivered: 'Хүлээн авсан', cancelled: 'Цуцлагдсан' },
    liveModal: {
      setup: 'Лайв эхлүүлэх', streaming: 'Лайв явагдаж байна',
      storeLabel: 'Дэлгүүр', platformLabel: 'Платформ', titleMn: 'Гарчиг (МН)', titleKo: 'Гарчиг (КО)',
      urlLabel: 'YouTube Live URL (эсвэл HLS .m3u8 URL)',
      urlHint: 'YouTube-ийн live URL эсвэл Amazon IVS-ийн .m3u8 URL — вебсайтад автоматаар харагдана',
      urlPlaceholder: 'https://youtube.com/watch?v=... эсвэл Amazon IVS URL',
      productsLabel: 'Лайвд оруулах бараанууд',
      startBtn: 'Лайв эхлүүлэх', registered: 'KBridge дээр лайв бүртгэгдсэн',
      shareLabel: 'Социал медиад хуваалцах линк',
      shareHint: 'YouTube/Facebook/TikTok тайлбарт энэ линкийг тавь → үзэгчид дарахад бараагаа худалдаж авна',
      viewBtn: 'Лайв харах', endBtn: 'Лайв дуусгах',
      restream: ['Браузерээс шууд лайв хийх (OBS шаардлагагүй):', 'Restream Studio нээнэ (доорх товч)', 'YouTube, Facebook, Instagram, TikTok холбоно', 'Камер/дэлгэцийг сонгоод "Go Live" дарна', 'Бүх платформд нэгэн зэрэг орно'],
      restreamBtn: 'Restream Studio нээх — лайв эхлүүлэх',
      obsSteps: ['OBS Studio тохируулга:', 'Settings → Stream → Service: YouTube - RTMPS → Connect Account', 'Start Streaming дарна', 'YouTube Studio-д "Live" харагдсаны дараа watch URL-ийг хуулна'],
      platforms: { restream: 'Restream Studio (браузер — OBS шаардлагагүй)', obs: 'OBS Studio', streamyard: 'StreamYard' },
    },
  },
};

export type Dict = typeof mn;

const ko: Dict = {
  nav: { live: '라이브', new: '신상품', shop: '쇼핑', brands: '브랜드', cart: '장바구니', search: '검색', account: '내 계정', menu: '메뉴', home: 'KBridge.Store 홈', language: '언어' },
  bar: { shipping: '몽골 전역 배송', live: '라이브 시청자 전용 특가' },
  cart: {
    title: '장바구니', close: '닫기', empty: '장바구니가 비어 있습니다', emptySub: '라이브 방송이나 쇼핑 페이지에서 상품을 담아 보세요.',
    watchLive: '라이브 보기', size: '사이즈', livePrice: '라이브 특가', remove: '삭제', total: '합계',
    shippingNote: '배송비는 다음 단계에서 계산됩니다.', checkout: '주문하기', minus: '빼기', plus: '더하기',
    formTitle: '주문 정보', orderConfirmed: '주문 확인됨',
    formName: '이름', formPhone: '전화번호', formAddress: '배송 주소',
    namePlaceholder: '홍길동', phonePlaceholder: '010-0000-0000', addressPlaceholder: '서울시 강남구...',
    confirmOrder: '주문하기', orderSent: '주문이 접수됐어요',
    orderSentSub: '주문을 접수했습니다. 곧 연락 드리겠습니다.',
    loginRequired: '주문하려면 먼저 로그인해 주세요', loginBtn: '로그인',
    orderError: '오류가 발생했습니다. 다시 시도해 주세요.',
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
    liveProducts: (n: number) => `라이브 상품 · ${n}`, backToList: '목록으로',
    freeShipping: '무료배송', buyNow: '구매하기', placeOrder: '주문하기',
    formName: '이름', formPhone: '전화번호', formAddress: '주소',
    namePlaceholder: '홍길동', phonePlaceholder: '010-0000-0000', addressPlaceholder: '서울시 강남구...',
    confirmOrder: '주문 확인', orderSent: '주문이 접수됐어요',
    orderSentSub: '주문을 접수했습니다. 곧 연락 드리겠습니다.',
    loginRequired: '주문하려면 먼저 로그인해 주세요', loginBtn: '로그인',
  },
  newPage: { eyebrow: '신상품 · 2026 겨울', titleA: '이번 주 ', titleEm: '입고' },
  brandsPage: {
    eyebrow: '입점 브랜드', title: '브랜드', items: (n) => `상품 ${n}개`, az: 'A — Z',
    sellerEyebrow: '입점 신청', sellerA: '당신의 브랜드를 라이브 ', sellerEm: '무대', sellerB: '에 올리세요.',
    sellerSub: '스튜디오, 쇼호스트, 배송까지 한 번에 지원합니다. 상품만 준비하세요.', apply: '신청하기',
  },
  weekdays: ['일', '월', '화', '수', '목', '금', '토'],
  dashboard: {
    sellerLabel: '판매자 대시보드',
    tabs: { overview: '개요', stores: '스토어', products: '상품', live: '라이브', orders: '주문' },
    addStore: '스토어 추가', startLive: '라이브 시작', addProduct: '상품 추가', add: '추가',
    storesTitle: '스토어 현황', productsTitle: '인기 상품',
    storeCount: (n) => `스토어 ${n}개`,
    productCount: (n) => `상품 ${n}개`,
    liveCount: (n) => `방송 ${n}개`,
    ordersCount: (n) => `주문 ${n}건`,
    storeProducts: '상품', storeOrders: '주문', storeRevenue: '매출',
    revenue: '매출', sold: (n) => `${n}개 판매`, stock: (n) => `재고 ${n}`,
    addLive: '라이브 추가', myLives: '내 라이브',
    noTitle: '제목 없는 라이브', noStreamUrl: 'Stream URL 없음 — /live 페이지에 표시 안 됨',
    endLive: '종료', endConfirm: '라이브를 종료하시겠습니까?',
    deleteConfirm: '이 라이브를 삭제하시겠습니까?', addUrl: 'URL 추가', urlSaved: '저장됨',
    allStores: '전체 스토어',
    orderStatus: { pending: '대기 중', confirmed: '확인됨', shipping: '배송 중', delivered: '배달 완료', cancelled: '취소됨' },
    liveModal: {
      setup: '라이브 시작', streaming: '라이브 방송 중',
      storeLabel: '스토어', platformLabel: '플랫폼', titleMn: '제목 (몽골어)', titleKo: '제목 (한국어)',
      urlLabel: 'YouTube Live URL (또는 HLS .m3u8 URL)',
      urlHint: 'YouTube 라이브 URL 또는 Amazon IVS의 .m3u8 URL — 웹사이트에 자동으로 표시됩니다',
      urlPlaceholder: 'https://youtube.com/watch?v=... 또는 Amazon IVS URL',
      productsLabel: '라이브에 소개할 상품',
      startBtn: '라이브 시작', registered: 'KBridge에 라이브 등록됨',
      shareLabel: 'SNS 공유 링크',
      shareHint: 'YouTube/Facebook/TikTok 설명에 이 링크를 넣으세요 → 시청자가 클릭하면 상품을 구매할 수 있습니다',
      viewBtn: '라이브 보기', endBtn: '라이브 종료',
      restream: ['브라우저에서 바로 라이브 (OBS 불필요):', 'Restream Studio 열기 (아래 버튼)', 'YouTube, Facebook, Instagram, TikTok 연결', '카메라/화면을 선택하고 "Go Live" 클릭', '모든 플랫폼에 동시 송출'],
      restreamBtn: 'Restream Studio 열기 — 라이브 시작',
      obsSteps: ['OBS Studio 설정:', 'Settings → Stream → Service: YouTube - RTMPS → Connect Account', 'Start Streaming 클릭', 'YouTube Studio에서 "Live" 표시 후 watch URL 복사'],
      platforms: { restream: 'Restream Studio (브라우저 — OBS 불필요)', obs: 'OBS Studio', streamyard: 'StreamYard' },
    },
  },
};

const en: Dict = {
  nav: { live: 'Live', new: 'New in', shop: 'Shop', brands: 'Brands', cart: 'Bag', search: 'Search', account: 'Account', menu: 'Menu', home: 'KBridge.Store home', language: 'Language' },
  bar: { shipping: 'Delivery across Mongolia', live: 'Exclusive prices for live viewers' },
  cart: {
    title: 'Your bag', close: 'Close', empty: 'Your bag is empty', emptySub: 'Pick something from a live show or from the shop.',
    watchLive: 'Watch live', size: 'Size', livePrice: 'Live price', remove: 'Remove', total: 'Total',
    shippingNote: 'Shipping is calculated at the next step.', checkout: 'Checkout', minus: 'Decrease', plus: 'Increase',
    formTitle: 'Order details', orderConfirmed: 'Order confirmed',
    formName: 'Name', formPhone: 'Phone', formAddress: 'Delivery address',
    namePlaceholder: 'Full name', phonePlaceholder: '+976 9900 1234', addressPlaceholder: 'District, block...',
    confirmOrder: 'Confirm order', orderSent: 'Order placed',
    orderSentSub: 'Your order has been received. We\'ll be in touch shortly.',
    loginRequired: 'Sign in to place your order', loginBtn: 'Sign in',
    orderError: 'An error occurred. Please try again.',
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
    liveProducts: (n: number) => `Live products · ${n}`, backToList: 'Back to list',
    freeShipping: 'Free shipping', buyNow: 'Buy now', placeOrder: 'Place order',
    formName: 'Name', formPhone: 'Phone', formAddress: 'Delivery address',
    namePlaceholder: 'Full name', phonePlaceholder: '+976 9900 1234', addressPlaceholder: 'District, block...',
    confirmOrder: 'Confirm order', orderSent: 'Order placed',
    orderSentSub: 'Your order has been received. We\'ll be in touch shortly.',
    loginRequired: 'Sign in to place your order', loginBtn: 'Sign in',
  },
  newPage: { eyebrow: 'New in · Winter 2026', titleA: 'Arrived ', titleEm: 'this week' },
  brandsPage: {
    eyebrow: 'Our brands', title: 'Brands', items: (n) => `${n} products`, az: 'A — Z',
    sellerEyebrow: 'Sell with us', sellerA: 'Put your brand on the live ', sellerEm: 'stage', sellerB: '.',
    sellerSub: 'Studio, hosts and delivery — we handle all of it. You just bring the product.', apply: 'Apply',
  },
  weekdays: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  dashboard: {
    sellerLabel: 'Seller dashboard',
    tabs: { overview: 'Overview', stores: 'Stores', products: 'Products', live: 'Live', orders: 'Orders' },
    addStore: 'Add store', startLive: 'Start live', addProduct: 'Add product', add: 'Add',
    storesTitle: 'Store overview', productsTitle: 'Top products',
    storeCount: (n) => `${n} stores`,
    productCount: (n) => `${n} products`,
    liveCount: (n) => `${n} shows`,
    ordersCount: (n) => `${n} orders`,
    storeProducts: 'products', storeOrders: 'orders', storeRevenue: 'Revenue',
    revenue: 'revenue', sold: (n) => `${n} sold`, stock: (n) => `stock ${n}`,
    addLive: 'Add live', myLives: 'My lives',
    noTitle: 'Untitled live', noStreamUrl: 'No stream URL — will not appear on /live',
    endLive: 'End', endConfirm: 'End this live?',
    deleteConfirm: 'Delete this live?', addUrl: 'Add URL', urlSaved: 'Saved',
    allStores: 'All stores',
    orderStatus: { pending: 'Pending', confirmed: 'Confirmed', shipping: 'Shipping', delivered: 'Delivered', cancelled: 'Cancelled' },
    liveModal: {
      setup: 'Start live', streaming: 'Live on air',
      storeLabel: 'Store', platformLabel: 'Platform', titleMn: 'Title (Mongolian)', titleKo: 'Title (Korean)',
      urlLabel: 'YouTube Live URL (or HLS .m3u8 URL)',
      urlHint: 'YouTube live URL or Amazon IVS .m3u8 URL — will appear automatically on the website',
      urlPlaceholder: 'https://youtube.com/watch?v=... or Amazon IVS URL',
      productsLabel: 'Products to feature in this live',
      startBtn: 'Start live', registered: 'Live registered on KBridge',
      shareLabel: 'Share link',
      shareHint: 'Put this link in your YouTube/Facebook/TikTok description → viewers click to shop',
      viewBtn: 'View live', endBtn: 'End live',
      restream: ['Stream from browser (no OBS needed):', 'Open Restream Studio (button below)', 'Connect YouTube, Facebook, Instagram, TikTok', 'Select camera/screen and click "Go Live"', 'Stream to all platforms at once'],
      restreamBtn: 'Open Restream Studio — go live',
      obsSteps: ['OBS Studio setup:', 'Settings → Stream → Service: YouTube - RTMPS → Connect Account', 'Click Start Streaming', 'Copy watch URL once "Live" appears in YouTube Studio'],
      platforms: { restream: 'Restream Studio (browser — no OBS)', obs: 'OBS Studio', streamyard: 'StreamYard' },
    },
  },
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
