import { ImageResponse } from 'next/og';

export const alt = 'KBridge.Store — Live shopping';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

/** Default share image (home + any page without its own picture). Latin text only: the built-in font has no Cyrillic. */
export default function OgImage() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: '#111111', color: '#F5F1EA', padding: 72 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          <div style={{ width: 64, height: 64, borderRadius: 16, background: '#F5F1EA', color: '#111', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 40, fontWeight: 700 }}>K</div>
          <div style={{ fontSize: 40, fontWeight: 700, letterSpacing: -1 }}>KBridge.Store</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 30, color: '#FF3B5C', fontWeight: 700 }}>
            <div style={{ width: 18, height: 18, borderRadius: 9, background: '#FF3B5C' }} /> LIVE SHOPPING
          </div>
          <div style={{ fontSize: 76, fontWeight: 700, lineHeight: 1.05, marginTop: 18, letterSpacing: -2 }}>Watch it live.</div>
          <div style={{ fontSize: 76, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2, color: '#9A948A' }}>Order in one tap.</div>
        </div>
        <div style={{ display: 'flex', fontSize: 26, color: '#9A948A' }}>Korea → Mongolia · curated brands at live-only prices</div>
      </div>
    ),
    size,
  );
}
