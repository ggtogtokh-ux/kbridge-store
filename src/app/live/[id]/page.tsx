import { notFound } from 'next/navigation';
import { lives, getLive, getProduct, type Product } from '@/lib/catalog';
import LiveRoom from '@/components/live/LiveRoom';

export function generateStaticParams() {
  return lives.map((l) => ({ id: l.id }));
}

export default async function LiveRoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const live = getLive(id);
  if (!live) notFound();
  const items = live.productIds.map(getProduct).filter((p): p is Product => Boolean(p));
  const others = lives.filter((l) => l.status === 'live' && l.id !== live.id);
  return <LiveRoom live={live} items={items} others={others} />;
}
