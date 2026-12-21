import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'KBridge.Store — Лайв дэлгүүр',
    short_name: 'KBridge',
    description: 'Лайвоор үзээд шууд захиал. 라이브로 보고 바로 주문. Watch live, order instantly.',
    start_url: '/?source=pwa',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#FAF8F4',
    theme_color: '#111111',
    lang: 'mn',
    categories: ['shopping', 'lifestyle'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Лайв', url: '/live', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
      { name: 'Профайл', url: '/account', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
    ],
  };
}
