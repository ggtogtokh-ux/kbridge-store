import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-ivory pt-[var(--nav-h)]">
      <div className="text-center px-6 max-w-md">
        <p className="display text-[120px] md:text-[160px] leading-none text-line select-none">404</p>
        <h1 className="display text-[32px] md:text-[44px] mt-4">Хуудас олдсонгүй</h1>
        <p className="text-sm text-stone mt-4 leading-relaxed">
          Та хайж буй хуудас устгагдсан, нэр нь өөрчлөгдсөн эсвэл байхгүй байна.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center mt-10">
          <Link href="/" className="btn btn-ink h-12 px-8">Нүүр хуудас</Link>
          <Link href="/shop" className="btn btn-line h-12 px-8">Дэлгүүр үзэх</Link>
        </div>
      </div>
    </main>
  );
}
