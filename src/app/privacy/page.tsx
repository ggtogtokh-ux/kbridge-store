import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Нууцлалын бодлого — KBridge.Store',
  description: 'KBridge.Store вэбсайтын нууцлалын бодлого, хэрэглэгчийн мэдээлэл хамгаалалт',
};

export default function PrivacyPage() {
  return (
    <div className="container-lux pt-14 md:pt-20 pb-32 max-w-3xl">
      <span className="eyebrow">KBridge.Store</span>
      <h1 className="display text-[52px] md:text-[72px] mt-3 mb-16">Нууцлалын бодлого</h1>

      <div className="prose-lux space-y-12">
        <section>
          <h2 className="display text-2xl mb-4">1. Мэдээлэл цуглуулалт</h2>
          <p className="text-sm text-stone leading-relaxed">
            Бид тантай харилцахдаа нэр, и-мэйл хаяг, утасны дугаар, хүргэлтийн хаяг зэрэг мэдээллийг цуглуулдаг.
            Вэбсайт хэрэглэхэд автоматаар IP хаяг, хөтөч, хуудасны үзэлтийн мэдээлэл бүртгэгддэг.
          </p>
        </section>

        <section>
          <h2 className="display text-2xl mb-4">2. Мэдээлэл ашиглалт</h2>
          <p className="text-sm text-stone leading-relaxed">
            Таны мэдээллийг захиалга боловсруулах, хүргэлтийг зохицуулах, мэдэгдэл илгээх, үйлчилгээ сайжруулах зорилгоор ашиглана.
            Гуравдагч этгээдэд зарахгүй, шилжүүлэхгүй.
          </p>
        </section>

        <section>
          <h2 className="display text-2xl mb-4">3. Мэдээлэл хамгаалалт</h2>
          <p className="text-sm text-stone leading-relaxed">
            Бид Supabase платформ ашиглан мэдээллийг шифрлэгдсэн байдлаар хадгалдаг. Нэвтрэх эрх хязгаарлагдмал бөгөөд зөвхөн эрх бүхий ажилтнууд хандана.
          </p>
        </section>

        <section>
          <h2 className="display text-2xl mb-4">4. Гэрээний хугацаа</h2>
          <p className="text-sm text-stone leading-relaxed">
            Захиалгын мэдээллийг 3 жил хадгалдаг. И-мэйл бүртгэлийн хаягийг таны хүсэлтээр устгана.
          </p>
        </section>

        <section>
          <h2 className="display text-2xl mb-4">5. Холбоо барих</h2>
          <p className="text-sm text-stone leading-relaxed">
            Нууцлалтай холбоотой асуулт байвал{' '}
            <a href="/contact" className="underline underline-offset-4 text-ink">холбоо барих</a> хуудсаар бидэнтэй холбогдоно уу.
          </p>
        </section>

        <p className="text-xs text-stone border-t border-line pt-8">Сүүлд шинэчлэгдсэн: 2026 оны 1 сар</p>
      </div>
    </div>
  );
}
