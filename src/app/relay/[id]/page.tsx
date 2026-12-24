import type { Metadata } from 'next';
import RelayClient from './RelayClient';

// notranslate: otherwise Chrome's "Google Translate" bubble ends up in the broadcast
export const metadata: Metadata = { title: 'KBridge relay', robots: { index: false, follow: false }, other: { google: 'notranslate' } };

/** Opened by Cloudflare RealtimeKit's Chrome, not by people: the bare picture that goes to Facebook, YouTube … */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <RelayClient id={(await params).id} />;
}
