'use client';

/** Browser built into Facebook / Instagram / TikTok …: Google refuses sign-in there. */
export function inAppBrowser(): 'android' | 'ios' | null {
  if (typeof navigator === 'undefined') return null;
  const ua = navigator.userAgent;
  if (!/FBAN|FBAV|FB_IAB|Instagram|TikTok|musical_ly|BytedanceWebview|Line\/|KAKAOTALK|Viber|; wv\)/i.test(ua)) return null;
  return /android/i.test(ua) ? 'android' : 'ios';
}

/** Android: open the same page in the real browser. */
export const externalUrl = (url: string) => `intent://${url.replace(/^https?:\/\//, '')}#Intent;scheme=https;S.browser_fallback_url=${encodeURIComponent(url)};end`;
