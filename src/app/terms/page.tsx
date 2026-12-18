import type { Metadata } from 'next';
import LegalPage from '@/components/ui/LegalPage';

export const metadata: Metadata = {
  title: 'Terms of Service · Үйлчилгээний нөхцөл · 이용약관 — KBridge.Store',
  description: 'KBridge.Store terms of service',
};

export default function TermsPage() {
  return <LegalPage doc="terms" />;
}
