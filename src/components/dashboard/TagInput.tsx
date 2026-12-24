'use client';

import { useState } from 'react';
import { X } from 'lucide-react';

/** Chips: tap a suggestion or type your own (Enter / comma adds). */
export default function TagInput({ value, onChange, presets, placeholder, label }: {
  value: string[]; onChange: (v: string[]) => void; presets: string[]; placeholder: string; label: string;
}) {
  const [text, setText] = useState('');
  const add = (raw: string) => {
    const next = [...value];
    raw.split(',').map((s) => s.trim().slice(0, 30)).filter(Boolean).forEach((s) => { if (!next.includes(s) && next.length < 30) next.push(s); });
    if (next.length !== value.length) onChange(next);
    setText('');
  };
  const rest = presets.filter((p) => !value.includes(p));
  return (
    <div>
      <div className="flex flex-wrap items-center gap-1.5 border border-line min-h-10 px-2 py-1.5 focus-within:border-ink">
        {value.map((v) => (
          <span key={v} className="h-7 pl-2.5 pr-1 rounded bg-ink text-ivory text-[12.5px] flex items-center gap-1">
            {v}<button type="button" onClick={() => onChange(value.filter((s) => s !== v))} aria-label={`− ${v}`} className="p-1"><X size={11} /></button>
          </span>
        ))}
        <input value={text} aria-label={label} placeholder={value.length ? '' : placeholder}
          onChange={(e) => (e.target.value.includes(',') ? add(e.target.value) : setText(e.target.value))}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(text); } else if (e.key === 'Backspace' && !text) onChange(value.slice(0, -1)); }}
          onBlur={() => add(text)}
          className="flex-1 min-w-[100px] h-7 bg-transparent text-sm outline-none" />
      </div>
      {rest.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-1.5">
          {rest.map((p) => <button key={p} type="button" onClick={() => add(p)} className="h-7 px-2.5 rounded border border-line text-[12px] text-stone hover:border-ink hover:text-ink">+ {p}</button>)}
        </div>
      )}
    </div>
  );
}
