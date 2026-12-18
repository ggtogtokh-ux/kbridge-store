import type { Metadata } from 'next';
import LegalPage from '@/components/ui/LegalPage';

export const metadata: Metadata = {
  title: 'Shipping & Returns · Хүргэлт & Буцаалт · 배송 & 반품 — KBridge.Store',
  description: 'KBridge.Store shipping and returns',
};

export default function ShippingPage() {
  return <LegalPage doc="shipping" />;
}
