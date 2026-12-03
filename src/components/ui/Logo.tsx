import { useId } from 'react';

/**
 * KBridge.Store logo — Mongolian endless knot (ulzii) + KBRIDGE. wordmark.
 * Colours follow `currentColor`, so it works on light and dark backgrounds;
 * only the dot keeps the brand red.
 */

const KNOT = 'M-14 -42 L-14 42 L-42 42 L-42 14 L42 14 L42 42 L14 42 L14 -42 L42 -42 L42 -14 L-42 -14 L-42 -42 Z';

export function UlziiMark({ size = 40, weight, className = '' }: { size?: number; weight?: number; className?: string }) {
  const id = useId().replace(/:/g, '');
  // heavier line at small sizes so the knot stays readable
  const sw = weight ?? (size < 28 ? 7 : size < 56 ? 5.5 : 4);
  const gap = Math.max(3, sw * 0.8);
  const d = sw / 2 + gap + 1.5;
  const overs = `M${-14 - d} -14 H${-14 + d} M14 ${-14 - d} V${-14 + d} M${14 - d} 14 H${14 + d} M-14 ${14 - d} V${14 + d}`;
  return (
    <svg width={size} height={size} viewBox="-64 -64 128 128" className={className} aria-hidden="true" focusable="false">
      <g transform="rotate(45)">
        <mask id={`ulzii-${id}`} maskUnits="userSpaceOnUse" x="-70" y="-70" width="140" height="140">
          <rect x="-70" y="-70" width="140" height="140" fill="#fff" />
          <path d={overs} fill="none" stroke="#000" strokeWidth={sw + gap * 2} />
        </mask>
        <path d={KNOT} fill="none" stroke="currentColor" strokeWidth={sw} strokeLinejoin="miter" mask={`url(#ulzii-${id})`} />
        <path d={overs} fill="none" stroke="currentColor" strokeWidth={sw} />
      </g>
    </svg>
  );
}

export default function Logo({
  size = 26,
  store = true,
  className = '',
}: {
  /** font size of KBRIDGE in px; the mark scales with it */
  size?: number;
  store?: boolean;
  className?: string;
}) {
  return (
    <span className={`inline-flex items-center ${className}`} style={{ gap: size * 0.55 }}>
      <UlziiMark size={Math.round(size * 1.55)} />
      <span className="flex flex-col items-start leading-none">
        <span
          className="keep-track"
          style={{ fontFamily: 'var(--font-cormorant), "Cormorant Garamond", serif', fontWeight: 400, fontSize: size, letterSpacing: '0.2em', lineHeight: 1 }}
        >
          KBRIDGE
          <span
            aria-hidden="true"
            style={{ display: 'inline-block', width: '0.19em', height: '0.19em', borderRadius: '50%', background: '#d7141a', marginLeft: '-0.04em' }}
          />
        </span>
        {store && (
          <span
            className="keep-track"
            style={{ fontFamily: 'var(--font-cormorant), "Cormorant Garamond", serif', fontWeight: 500, fontSize: Math.max(7, size * 0.17), letterSpacing: '0.9em', marginTop: size * 0.16, opacity: 0.7 }}
          >
            STORE
          </span>
        )}
      </span>
    </span>
  );
}
