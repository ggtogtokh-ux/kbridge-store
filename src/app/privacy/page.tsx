import type { Metadata } from 'next';
import LegalPage from '@/components/ui/LegalPage';

export const metadata: Metadata = {
  title: 'Privacy Policy · Нууцлалын бодлого · 개인정보처리방침 — KBridge.Store',
  description: 'KBridge.Store privacy policy',
};

export default function PrivacyPage() {
  return <LegalPage doc="privacy" />;
}
