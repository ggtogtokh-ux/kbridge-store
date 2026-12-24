'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import { useBackClose } from '@/lib/useBackClose';
import { fmtPrice, type Product } from '@/lib/catalog';
import { useT } from '@/lib/tx';

export type Choice = { size?: string; color?: string };
type HasOptions = Pick<Product, 'sizes' | 'colors'>;

export const hasOptions = (p: HasOptions) => !!(p.sizes?.length || p.colors?.length);
/** Something to choose from is still not chosen. */
export const needsChoice = (p: HasOptions, c: Choice) => (!!p.sizes?.length && !c.size) || (!!p.colors?.length && !c.color);

/** Size / colour buttons. Nothing is preselected, so nobody orders a wrong size by accident. */
export default function OptionPicker({ p, value, onChange, warn }: { p: HasOptions; value: Choice; onChange: (c: Choice) => void; warn?: boolean }) {
  const O = useT().opt;
  const rows = ([['size', O.size, p.sizes], ['color', O.color, p.colors]] as const).filter(([, , l]) => l?.length);
  return (
    <div className="space-y-4">
      {rows.map(([k, label, list]) => (
        <div key={k} role="radiogroup" aria-label={label}>
          <p className="text-[13px] font-semibold mb-2">{label}{warn && !value[k] && <span className="ml-2 font-normal text-live">{O.choose}</span>}</p>
          <div className="flex flex-wrap gap-2">
            {list!.map((s) => (
              <button key={s} type="button" role="radio" aria-checked={value[k] === s} onClick={() => onChange({ ...value, [k]: s })}
                className={`min-w-12 h-11 px-3.5 rounded-lg text-[14px] border transition-colors ${value[k] === s ? 'border-ink bg-ink text-ivory' : 'border-line hover:border-ink'}`}>
                {s}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Bottom sheet shown when a product with options is added from a list, live or replay. */
export function OptionSheet({ p, price, onClose, onDone }: { p: Product; price: number; onClose: () => void; onDone: (c: Choice) => void }) {
  const x = useT();
  const dismiss = useBackClose(true, onClose);
  const [c, setC] = useState<Choice>({});
  const [warn, setWarn] = useState(false);
  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center" role="dialog" aria-modal="true" aria-label={p.name}>
      <div className="absolute inset-0 bg-ink/50" onClick={dismiss} />
      <div className="relative bg-ivory text-ink w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-5 pb-[calc(20px+env(safe-area-inset-bottom))] max-h-[85vh] overflow-y-auto">
        <div className="flex items-center gap-3 mb-5">
          <img src={p.img} alt="" className="w-14 h-14 rounded-lg object-cover bg-sand shrink-0" />
          <div className="flex-1 min-w-0"><p className="text-[14.5px] font-medium truncate">{p.name}</p><p className="text-[15px] font-bold tabular-nums">{fmtPrice(price)}</p></div>
          <button onClick={dismiss} aria-label={x.common.close} className="p-2 -mr-2 self-start"><X size={20} /></button>
        </div>
        <OptionPicker p={p} value={c} onChange={setC} warn={warn} />
        <button onClick={() => (needsChoice(p, c) ? setWarn(true) : onDone(c))} className="mt-6 w-full h-12 rounded-full bg-ink text-ivory text-[14.5px] font-semibold">{x.live.addCart}</button>
      </div>
    </div>
  );
}
