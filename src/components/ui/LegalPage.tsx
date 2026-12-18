'use client';

import Link from 'next/link';
import { useI18n } from '@/lib/i18n';
import { terms, privacy, shipping, type LegalDoc } from '@/lib/legal';

const DOCS = { terms, privacy, shipping };

/** Renders "[text](/href)" links inside plain text. */
function Rich({ text }: { text: string }) {
  const parts = text.split(/(\[[^\]]+\]\([^)]+\))/g);
  return (
    <>
      {parts.map((part, i) => {
        const m = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
        return m
          ? <Link key={i} href={m[2]} className="underline underline-offset-4 text-ink">{m[1]}</Link>
          : <span key={i}>{part}</span>;
      })}
    </>
  );
}

export default function LegalPage({ doc }: { doc: keyof typeof DOCS }) {
  const { lang } = useI18n();
  const d: LegalDoc = DOCS[doc][lang] ?? DOCS[doc].mn;
  return (
    <div className="container-lux pt-10 md:pt-20 pb-32 max-w-3xl">
      <span className="eyebrow">{d.eyebrow}</span>
      <h1 className="display text-[40px] md:text-[72px] mt-3 mb-12 md:mb-16 leading-tight">{d.title}</h1>

      <div className="space-y-12 text-sm leading-relaxed text-stone">
        {d.sections.map((s) => (
          <section key={s.h}>
            <h2 className="display text-2xl text-ink mb-4">{s.h}</h2>
            {s.p && <div className="space-y-3">{s.p.map((t, i) => <p key={i}><Rich text={t} /></p>)}</div>}
            {s.rows && (
              <div className="border-t border-line divide-y divide-line">
                {s.rows.map(([k, v]) => (
                  <div key={k} className="grid sm:grid-cols-2 gap-1 sm:gap-2 py-4">
                    <span className="text-ink font-medium">{k}</span>
                    <span>{v}</span>
                  </div>
                ))}
              </div>
            )}
            {s.list && <ul className="space-y-2 list-disc list-inside">{s.list.map((t) => <li key={t}>{t}</li>)}</ul>}
            {s.note && <p className="mt-5 text-xs text-mute">{s.note}</p>}
          </section>
        ))}

        {d.cta && (
          <section className="bg-sand p-6 md:p-8 rounded-xl">
            <h2 className="display text-xl text-ink mb-3">{d.cta.h}</h2>
            <p className="mb-5">{d.cta.p}</p>
            <Link href={d.cta.href} className="btn btn-ink h-11 px-6 text-xs inline-flex items-center">{d.cta.btn}</Link>
          </section>
        )}

        {d.updated && <p className="text-xs text-stone border-t border-line pt-8">{d.updated}</p>}
      </div>
    </div>
  );
}
