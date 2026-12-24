import type { Metadata, Viewport } from 'next';
import { Inter, Cormorant_Garamond, Noto_Sans_KR, Noto_Serif_KR } from 'next/font/google';
import './globals.css';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import CartDrawer from '@/components/layout/CartDrawer';
import SavedToast from '@/components/layout/SavedToast';
import OfflineBar from '@/components/layout/OfflineBar';
import BottomNav from '@/components/layout/BottomNav';
import OrderNotifier from '@/components/layout/OrderNotifier';
import PwaSetup from '@/components/pwa/PwaSetup';
import { Analytics } from '@vercel/analytics/next';
import { CartProvider } from '@/lib/cart';
import { LangProvider } from '@/lib/i18n';
import { AuthProvider } from '@/lib/auth';
import { SITE_URL } from '@/lib/serverDb';

// cyrillic-ext is required for Mongolian Ө ө Ү ү
const inter = Inter({
  subsets: ['latin', 'cyrillic', 'cyrillic-ext'],
  weight: ['300', '400', '500', '600'],
  variable: '--font-inter',
});

const cormorant = Cormorant_Garamond({
  subsets: ['latin', 'cyrillic', 'cyrillic-ext'],
  weight: ['300', '400', '500'],
  style: ['normal', 'italic'],
  variable: '--font-cormorant',
});

// Hangul fallbacks — the browser only downloads the slices it needs
const notoSans = Noto_Sans_KR({ weight: ['300', '400', '500'], variable: '--font-noto-sans', preload: false });
const notoSerif = Noto_Serif_KR({ weight: ['300', '400', '500'], variable: '--font-noto-serif', preload: false });

const SITE_DESC = 'Шууд нэвтрүүлгээр бараагаа үзэж, лайв үнээр шууд захиална. Watch curated brands live and order at live-only prices. 라이브로 보고 바로 주문하세요.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'KBridge.Store — Live shopping · Лайв дэлгүүр · 라이브 쇼핑',
  description: SITE_DESC,
  keywords: 'лайв дэлгүүр, live commerce, 라이브 커머스, онлайн дэлгүүр, Монгол, KBridge',
  applicationName: 'KBridge',
  openGraph: {
    type: 'website',
    siteName: 'KBridge.Store',
    title: 'KBridge.Store — Лайв дэлгүүр',
    description: SITE_DESC,
    locale: 'mn_MN',
    alternateLocale: ['ko_KR', 'en_US'],
  },
  twitter: { card: 'summary_large_image' },
  appleWebApp: { capable: true, title: 'KBridge', statusBarStyle: 'black-translucent' },
  formatDetection: { telephone: false },
};

// viewport-fit=cover lets the bottom tab bar / live player respect the iPhone home indicator
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#111111' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="mn" className={`${inter.variable} ${cormorant.variable} ${notoSans.variable} ${notoSerif.variable}`}>
      <body className="min-h-screen flex flex-col pb-[calc(58px+env(safe-area-inset-bottom))] lg:pb-0">
        <LangProvider>
          <AuthProvider>
            <CartProvider>
              <Navbar />
              <main className="flex-1">{children}</main>
              <Footer />
              <CartDrawer />
              <BottomNav />
              <OrderNotifier />
              <OfflineBar />
              <SavedToast />
              <PwaSetup />
            </CartProvider>
          </AuthProvider>
        </LangProvider>
        <Analytics />
      </body>
    </html>
  );
}
