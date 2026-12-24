import type { Metadata } from 'next';
import SavedList from '@/components/product/SavedList';

export const metadata: Metadata = { title: 'Хадгалсан бараа — KBridge.Store', robots: { index: false } };

export default function Page() {
  return <SavedList />;
}
