const brands = [
  'Nike', 'COS', 'Arket', 'Massimo Dutti', 'Zara', 'KBridge Atelier',
  'Mango', 'Uniqlo', 'BeautyMN', 'KBridge Jewelry', 'HomeDecorMN',
];

export default function BrandTicker() {
  const doubled = [...brands, ...brands];
  return (
    <div className="border-y border-line py-7 overflow-hidden" aria-label="Brands">
      <div className="marquee flex w-max items-center">
        {doubled.map((b, i) => (
          <span key={i} className="flex items-center">
            <span className="display italic text-[26px] text-stone whitespace-nowrap px-10">{b}</span>
            <span className="text-gold text-xs">✦</span>
          </span>
        ))}
      </div>
    </div>
  );
}
