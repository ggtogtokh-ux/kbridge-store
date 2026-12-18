import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Үйлчилгээний нөхцөл — KBridge.Store',
  description: 'KBridge.Store вэбсайтын үйлчилгээний нөхцөл, захиалга, хүргэлт, буцаалтын журам',
};

export default function TermsPage() {
  return (
    <div className="container-lux pt-14 md:pt-20 pb-32 max-w-3xl">
      <span className="eyebrow">KBridge.Store</span>
      <h1 className="display text-[52px] md:text-[72px] mt-3 mb-16">Үйлчилгээний нөхцөл</h1>

      <div className="prose-lux space-y-12">
        <section>
          <h2 className="display text-2xl mb-4">1. Ерөнхий нөхцөл</h2>
          <p className="text-sm text-stone leading-relaxed">
            KBridge.Store вэбсайтад нэвтэрснээр та энэхүү үйлчилгээний нөхцөлийг зөвшөөрч байна.
            Манай платформ Монгол дахь Солонгосын бараа, бүтээгдэхүүний лайв шоппингийг дэмждэг.
          </p>
        </section>

        <section>
          <h2 className="display text-2xl mb-4">2. Захиалга, төлбөр</h2>
          <div className="space-y-3 text-sm text-stone leading-relaxed">
            <p>Захиалга өгснөөр та барааны үнийг төлөх үүрэгтэй болно.</p>
            <p>Төлбөрийг бэлэн мөнгө, карт болон банкны шилжүүлгээр хийж болно.</p>
            <p>Захиалга баталгаажсаны дараа и-мэйл эсвэл утсаар мэдэгдэл ирнэ.</p>
          </div>
        </section>

        <section>
          <h2 className="display text-2xl mb-4">3. Хүргэлт</h2>
          <p className="text-sm text-stone leading-relaxed">
            Хүргэлтийн нөхцөл, хугацаа, үнийн мэдээллийг{' '}
            <a href="/shipping" className="underline underline-offset-4 text-ink">хүргэлтийн бодлого</a> хуудаснаас үзнэ үү.
          </p>
        </section>

        <section>
          <h2 className="display text-2xl mb-4">4. Буцаалт, солилт</h2>
          <p className="text-sm text-stone leading-relaxed">
            Бараа хүлээн авснаас хойш 7 хоногийн дотор буцааж болно. Гэмтэлтэй, буруу бараа ирсэн тохиолдолд бүрэн буцаалт хийнэ.
            Дэлгэрэнгүйг{' '}
            <a href="/shipping" className="underline underline-offset-4 text-ink">хүргэлт &amp; буцаалт</a> хуудаснаас үзнэ үү.
          </p>
        </section>

        <section>
          <h2 className="display text-2xl mb-4">5. Лайв шоппинг</h2>
          <p className="text-sm text-stone leading-relaxed">
            Лайв дамжуулалтын үеэр тусгай үнэ болон урамшуулал нэмэгдэж болно. Лайвын үнэ зөвхөн дамжуулалтын хугацаанд хүчинтэй.
          </p>
        </section>

        <section>
          <h2 className="display text-2xl mb-4">6. Дэлгүүр эзэмшигчид</h2>
          <p className="text-sm text-stone leading-relaxed">
            KBridge.Store платформд дэлгүүр нээхийг хүсвэл{' '}
            <a href="/contact" className="underline underline-offset-4 text-ink">бидэнтэй холбогдоно</a> уу.
            Бараа, мэдээллийн үнэн зөв байдлыг дэлгүүр эзэмшигч хариуцна.
          </p>
        </section>

        <p className="text-xs text-stone border-t border-line pt-8">Сүүлд шинэчлэгдсэн: 2026 оны 1 сар</p>
      </div>
    </div>
  );
}
