import type { Metadata } from 'next';
import ControlRoom from '@/components/multilive/ControlRoom';

export const metadata: Metadata = { title: 'Live — KBridge.Store', robots: { index: false } };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <ControlRoom id={(await params).id} />;
}
