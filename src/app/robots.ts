import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/dashboard', '/account'] },
    sitemap: 'https://kbridge-store.vercel.app/sitemap.xml',
  };
}
