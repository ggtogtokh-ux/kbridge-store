/**
 * Legal / info page content in MN / KO / EN.
 * Inline links use [text](/path) syntax.
 */
export type LegalSection = { h: string; p?: string[]; rows?: [string, string][]; list?: string[]; note?: string };
export type LegalDoc = { eyebrow: string; title: string; sections: LegalSection[]; updated?: string; cta?: { h: string; p: string; btn: string; href: string } };
type Lang = 'mn' | 'ko' | 'en';

export const terms: Record<Lang, LegalDoc> = {
  mn: {
    eyebrow: 'KBridge.Store', title: 'Үйлчилгээний нөхцөл', updated: 'Сүүлд шинэчлэгдсэн: 2026 оны 12 сар',
    sections: [
      { h: '1. Ерөнхий нөхцөл', p: ['KBridge.Store вэбсайтад нэвтэрснээр та энэхүү үйлчилгээний нөхцөлийг зөвшөөрч байна. Манай платформ Монгол дахь Солонгосын бараа, бүтээгдэхүүний лайв шоппингийг дэмждэг.'] },
      { h: '2. Захиалга, төлбөр', p: ['Захиалга өгснөөр та барааны үнийг төлөх үүрэгтэй болно.', 'Төлбөрийг QPay-ээр (банкны апп) төлнө. 24 цагийн дотор төлөөгүй захиалга автоматаар цуцлагдана.', 'Захиалга баталгаажсаны дараа и-мэйл эсвэл утсаар мэдэгдэл ирнэ.'] },
      { h: '3. Хүргэлт', p: ['Хүргэлтийн нөхцөл, хугацаа, үнийн мэдээллийг [хүргэлтийн бодлого](/shipping) хуудаснаас үзнэ үү.'] },
      { h: '4. Буцаалт, солилт', p: ['Бараа хүлээн авснаас хойш 7 хоногийн дотор буцааж болно. Гэмтэлтэй, буруу бараа ирсэн тохиолдолд бүрэн буцаалт хийнэ. Дэлгэрэнгүйг [хүргэлт & буцаалт](/shipping) хуудаснаас үзнэ үү.'] },
      { h: '5. Лайв шоппинг', p: ['Лайв дамжуулалтын үеэр тусгай үнэ болон урамшуулал нэмэгдэж болно. Лайвын үнэ зөвхөн дамжуулалтын хугацаанд хүчинтэй.'] },
      { h: '6. Купон', p: ['Шинээр бүртгүүлсэн хэрэглэгчид нэг удаагийн хөнгөлөлтийн купон олгоно. Купоныг бэлэн мөнгөөр солих, бусдад шилжүүлэх боломжгүй бөгөөд хүчинтэй хугацаа дууссаны дараа ашиглах боломжгүй.'] },
      { h: '7. Дэлгүүр эзэмшигчид', p: ['KBridge.Store платформд дэлгүүр нээхийг хүсвэл [бидэнтэй холбогдоно](/contact) уу. Бараа, мэдээллийн үнэн зөв байдлыг дэлгүүр эзэмшигч хариуцна.'] },
    ],
  },
  ko: {
    eyebrow: 'KBridge.Store', title: '이용약관', updated: '최종 업데이트: 2026년 12월',
    sections: [
      { h: '1. 일반 조항', p: ['KBridge.Store 웹사이트를 이용함으로써 귀하는 본 이용약관에 동의합니다. 본 플랫폼은 몽골에서 한국 상품의 라이브 쇼핑을 지원합니다.'] },
      { h: '2. 주문 및 결제', p: ['주문을 하시면 상품 대금을 결제할 의무가 발생합니다.', '결제는 QPay(은행 앱)로 진행됩니다. 24시간 안에 결제하지 않은 주문은 자동으로 취소됩니다.', '주문이 확인되면 이메일 또는 전화로 안내해 드립니다.'] },
      { h: '3. 배송', p: ['배송 조건, 기간, 요금은 [배송 정책](/shipping) 페이지에서 확인하세요.'] },
      { h: '4. 반품 및 교환', p: ['상품 수령 후 7일 이내에 반품할 수 있습니다. 파손되었거나 잘못된 상품이 도착한 경우 전액 환불해 드립니다. 자세한 내용은 [배송 & 반품](/shipping) 페이지를 참조하세요.'] },
      { h: '5. 라이브 쇼핑', p: ['라이브 방송 중에는 특별 가격 및 혜택이 제공될 수 있습니다. 라이브 가격은 방송 시간 동안에만 유효합니다.'] },
      { h: '6. 쿠폰', p: ['신규 가입 회원에게 1회용 할인 쿠폰을 지급합니다. 쿠폰은 현금으로 교환하거나 타인에게 양도할 수 없으며, 유효기간이 지나면 사용할 수 없습니다.'] },
      { h: '7. 스토어 운영자', p: ['KBridge.Store에 스토어를 개설하려면 [문의해 주세요](/contact). 상품 및 정보의 정확성은 스토어 운영자에게 책임이 있습니다.'] },
    ],
  },
  en: {
    eyebrow: 'KBridge.Store', title: 'Terms of Service', updated: 'Last updated: December 2026',
    sections: [
      { h: '1. General', p: ['By using the KBridge.Store website you agree to these Terms of Service. Our platform supports live shopping for Korean products in Mongolia.'] },
      { h: '2. Orders & payment', p: ['By placing an order you agree to pay the price of the items.', 'Payment is made with QPay (bank app). Orders not paid within 24 hours are cancelled automatically.', 'Once your order is confirmed you will be notified by email or phone.'] },
      { h: '3. Shipping', p: ['See the [shipping policy](/shipping) page for delivery terms, times and fees.'] },
      { h: '4. Returns & exchanges', p: ['Items can be returned within 7 days of receipt. Damaged or incorrect items are fully refunded. See [shipping & returns](/shipping) for details.'] },
      { h: '5. Live shopping', p: ['Special prices and promotions may be offered during live streams. Live prices are valid only during the broadcast.'] },
      { h: '6. Coupons', p: ['New members receive a one-time discount coupon. Coupons cannot be exchanged for cash or transferred, and cannot be used after they expire.'] },
      { h: '7. Store owners', p: ['To open a store on KBridge.Store, please [contact us](/contact). Store owners are responsible for the accuracy of their products and information.'] },
    ],
  },
};

export const privacy: Record<Lang, LegalDoc> = {
  mn: {
    eyebrow: 'KBridge.Store', title: 'Нууцлалын бодлого', updated: 'Сүүлд шинэчлэгдсэн: 2026 оны 12 сар',
    sections: [
      { h: '1. Мэдээлэл цуглуулалт', p: ['Бид тантай харилцахдаа нэр, и-мэйл хаяг, утасны дугаар, хүргэлтийн хаяг зэрэг мэдээллийг цуглуулдаг. Вэбсайт хэрэглэхэд автоматаар IP хаяг, хөтөч, хуудасны үзэлтийн мэдээлэл бүртгэгддэг.'] },
      { h: '2. Мэдээлэл ашиглалт', p: ['Таны мэдээллийг захиалга боловсруулах, хүргэлтийг зохицуулах, мэдэгдэл илгээх, үйлчилгээ сайжруулах зорилгоор ашиглана. Гуравдагч этгээдэд зарахгүй, шилжүүлэхгүй.'] },
      { h: '3. Мэдээлэл хамгаалалт', p: ['Бид Supabase платформ ашиглан мэдээллийг шифрлэгдсэн байдлаар хадгалдаг. Нэвтрэх эрх хязгаарлагдмал бөгөөд зөвхөн эрх бүхий ажилтнууд хандана.'] },
      { h: '4. Хадгалах хугацаа', p: ['Захиалгын мэдээллийг 3 жил хадгалдаг. И-мэйл бүртгэлийн хаягийг таны хүсэлтээр устгана.'] },
      { h: '5. Холбоо барих', p: ['Нууцлалтай холбоотой асуулт байвал [холбоо барих](/contact) хуудсаар бидэнтэй холбогдоно уу.'] },
    ],
  },
  ko: {
    eyebrow: 'KBridge.Store', title: '개인정보처리방침', updated: '최종 업데이트: 2026년 12월',
    sections: [
      { h: '1. 수집하는 정보', p: ['당사는 이름, 이메일 주소, 전화번호, 배송지 주소 등의 정보를 수집합니다. 웹사이트 이용 시 IP 주소, 브라우저, 페이지 조회 정보가 자동으로 기록됩니다.'] },
      { h: '2. 정보 이용', p: ['귀하의 정보는 주문 처리, 배송 조정, 알림 발송 및 서비스 개선을 위해 사용됩니다. 제3자에게 판매하거나 제공하지 않습니다.'] },
      { h: '3. 정보 보호', p: ['당사는 Supabase 플랫폼을 사용하여 정보를 암호화하여 저장합니다. 접근 권한은 제한되어 있으며 권한이 있는 직원만 접근할 수 있습니다.'] },
      { h: '4. 보관 기간', p: ['주문 정보는 3년간 보관합니다. 이메일 계정은 요청 시 삭제해 드립니다.'] },
      { h: '5. 문의', p: ['개인정보 관련 문의는 [문의하기](/contact) 페이지를 이용해 주세요.'] },
    ],
  },
  en: {
    eyebrow: 'KBridge.Store', title: 'Privacy Policy', updated: 'Last updated: December 2026',
    sections: [
      { h: '1. Information we collect', p: ['We collect information such as your name, email address, phone number and delivery address. When you use the website, your IP address, browser and page views are recorded automatically.'] },
      { h: '2. How we use it', p: ['We use your information to process orders, arrange delivery, send notifications and improve our service. We never sell or share it with third parties.'] },
      { h: '3. Data protection', p: ['We store data encrypted on the Supabase platform. Access is restricted to authorized staff only.'] },
      { h: '4. Retention', p: ['Order information is kept for 3 years. Your email account is deleted on request.'] },
      { h: '5. Contact', p: ['For privacy questions, please reach us through the [contact](/contact) page.'] },
    ],
  },
};

export const shipping: Record<Lang, LegalDoc> = {
  mn: {
    eyebrow: 'Мэдээлэл', title: 'Хүргэлт & Буцаалт',
    sections: [
      { h: 'Хүргэлтийн нөхцөл', rows: [['Улаанбаатар хот', '24 цагийн дотор'], ['Орон нутаг', '2–4 ажлын өдөр'], ['Хүргэлтийн төлбөр', 'Дэлгүүр бүр өөрөө тогтооно. Барааны хуудас болон сагсанд харагдана'], ['Хүргэлтийн цаг', 'Даваа–Бямба 09:00–21:00']], note: 'Хүргэлтийн явцыг "Захиалга хянах" хуудас болон профайлаасаа харна. Мэдэгдэл асаасан бол утсанд тань мэдэгдэл ирнэ.' },
      { h: 'Буцаалтын нөхцөл', rows: [['Буцаах хугацаа', 'Хүлээн авснаас хойш 7 хоногийн дотор'], ['Нөхцөл', 'Шошго, сав баглаа бүрэн байх, ашиглагдаагүй байх'], ['Буцаах арга', 'Манай менежерт холбогдоод бараагаа буцаана уу'], ['Мөнгө буцаах хугацаа', 'Бараа хүлээн авснаас хойш 3–5 ажлын өдөр']] },
      { h: 'Буцаах боломжгүй бараа', list: ['Хэрэглэгдсэн буюу угаагдсан бараа', 'Шошго тасарсан, сав баглаа гэмтсэн бараа', 'Дотор хувцас, арьс арчилгааны бүтээгдэхүүн', 'Лайв захиалгын хямдруулсан үнийн бараа (тусгай нөхцөл)'] },
    ],
    cta: { h: 'Асуулт байна уу?', p: 'Хүргэлт, буцаалттай холбоотой асуултаа бидэнд илгээнэ үү.', btn: 'Холбоо барих', href: '/contact' },
  },
  ko: {
    eyebrow: '안내', title: '배송 & 반품',
    sections: [
      { h: '배송 안내', rows: [['울란바토르 시내', '24시간 이내'], ['지방', '영업일 기준 2–4일'], ['배송비', '스토어별로 다르며 상품 페이지와 장바구니에 표시됩니다'], ['배송 시간', '월–토 09:00–21:00']], note: '배송 현황은 "주문 조회" 페이지와 내 정보에서 확인할 수 있습니다. 알림을 켜면 휴대폰으로 알려드립니다.' },
      { h: '반품 안내', rows: [['반품 기간', '수령 후 7일 이내'], ['조건', '택과 포장이 온전하고 사용하지 않은 상품'], ['반품 방법', '담당 매니저에게 연락 후 반품해 주세요'], ['환불 기간', '상품 회수 후 영업일 기준 3–5일']] },
      { h: '반품 불가 상품', list: ['사용했거나 세탁한 상품', '택이 제거되었거나 포장이 훼손된 상품', '속옷 및 스킨케어 제품', '라이브 특가 할인 상품 (별도 조건)'] },
    ],
    cta: { h: '문의사항이 있으신가요?', p: '배송 및 반품 관련 문의를 보내주세요.', btn: '문의하기', href: '/contact' },
  },
  en: {
    eyebrow: 'Info', title: 'Shipping & Returns',
    sections: [
      { h: 'Shipping', rows: [['Ulaanbaatar', 'Within 24 hours'], ['Countryside', '2–4 business days'], ['Delivery fee', 'Set by each store and shown on the product page and in the cart'], ['Delivery hours', 'Mon–Sat 09:00–21:00']], note: 'Follow your delivery on the "Track order" page or in your profile. Turn on notifications to get updates on your phone.' },
      { h: 'Returns', rows: [['Return window', 'Within 7 days of receipt'], ['Condition', 'Unused, with tags and packaging intact'], ['How to return', 'Contact our manager to arrange the return'], ['Refund time', '3–5 business days after we receive the item']] },
      { h: 'Non-returnable items', list: ['Used or washed items', 'Items with removed tags or damaged packaging', 'Underwear and skincare products', 'Discounted live-sale items (special terms)'] },
    ],
    cta: { h: 'Questions?', p: 'Send us your questions about shipping and returns.', btn: 'Contact us', href: '/contact' },
  },
};
