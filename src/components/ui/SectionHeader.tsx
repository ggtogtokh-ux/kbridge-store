import Link from 'next/link';

export default function SectionHeader({
  eyebrow, title, href, linkLabel, live,
}: { eyebrow: string; title: React.ReactNode; href?: string; linkLabel?: string; live?: boolean }) {
  return (
    <div className="flex items-end justify-between gap-6 mb-10 md:mb-14">
      <div>
        <div className="flex items-center gap-2.5 mb-4">
          {live && <span className="live-dot w-1.5 h-1.5 rounded-full bg-live" />}
          <span className="eyebrow">{eyebrow}</span>
        </div>
        <h2 className="display text-[40px] md:text-[56px]">{title}</h2>
      </div>
      {href && (
        <Link href={href} className="link-u text-[11px] tracking-[0.2em] uppercase shrink-0 mb-2">
          {linkLabel}
        </Link>
      )}
    </div>
  );
}
