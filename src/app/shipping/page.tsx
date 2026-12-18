import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Хүргэлт & Буцаалт — KBridge.Store',
  description: 'Хүргэлтийн нөхцөл, хугацаа, буцаалтын журам — KBridge.Store',
};

export default function ShippingPage() {
  return (
    <div className="container-lux pt-14 md:pt-20 pb-32 max-w-3xl">
      <span className="eyebrow">Мэдээлэл</span>
      <h1 className="display text-[52px] md:text-[72px] mt-3 mb-16">Хүргэлт &amp; Буцаалт</h1>

      <div className="space-y-14 text-sm leading-relaxed text-stone">

        <section>
          <h2 className="display text-2xl text-ink mb-5">Хүргэлтийн нөхцөл</h2>
          <div className="border-t border-line divide-y divide-line">
            {[
              ['Улаанбаатар хот', '24 цагийн дотор · Үнэгүй (200,000₮-өөс дээш)'],
              ['Орон нутаг', '2–4 ажлын өдөр · 5,000–8,000₮'],
              ['Яаралтай хүргэлт (УБ)', 'Ижил өдрийн дотор · 15,000₮'],
              ['Хүргэлтийн цаг', 'Даваа–Бямба 09:00–21:00'],
            ].map(([label, val]) => (
              <div key={label} className="grid sm:grid-cols-2 gap-2 py-5">
                <span className="text-ink font-medium">{label}</span>
                <span>{val}</span>
              </div>
            ))}
          </div>
          <p className="mt-6 text-xs text-mute">Захиалга баталгаажсаны дараа утасны дугаарт мессеж ирнэ. Хүргэлтийн явцыг мессежээр мэдэгдэнэ.</p>
        </section>

        <section>
          <h2 className="display text-2xl text-ink mb-5">Буцаалтын нөхцөл</h2>
          <div className="border-t border-line divide-y divide-line">
            {[
              ['Буцаах хугацаа', 'Хүлээн авснаас хойш 7 хоногийн дотор'],
              ['Нөхцөл', 'Шошго, сав баглаа бүрэн байх, ашиглагдаагүй байх'],
              ['Буцаах арга', 'Манай менежерт холбогдоод бараагаа буцаана уу'],
              ['Мөнгө буцаах хугацаа', 'Бараа хүлээн авснаас хойш 3–5 ажлын өдөр'],
            ].map(([label, val]) => (
              <div key={label} className="grid sm:grid-cols-2 gap-2 py-5">
                <span className="text-ink font-medium">{label}</span>
                <span>{val}</span>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="display text-2xl text-ink mb-5">Буцаах боломжгүй бараа</h2>
          <ul className="space-y-2 list-disc list-inside">
            <li>Хэрэглэгдсэн буюу угаагдсан бараа</li>
            <li>Шошго тасарсан, сав баглаа гэмтсэн бараа</li>
            <li>Дотор хувцас, арьс арчилгааны бүтээгдэхүүн</li>
            <li>Лайв захиалгын хямдруулсан үнийн бараа (тусгай нөхцөл)</li>
          </ul>
        </section>

        <section className="bg-sand p-8">
          <h2 className="display text-xl text-ink mb-3">Асуулт байна уу?</h2>
          <p className="mb-5">Хүргэлт, буцаалттай холбоотой асуултаа бидэнд илгээнэ үү.</p>
          <Link href="/contact" className="btn btn-ink h-11 px-6 text-xs inline-flex items-center">Холбоо барих</Link>
        </section>
      </div>
    </div>
  );
}
