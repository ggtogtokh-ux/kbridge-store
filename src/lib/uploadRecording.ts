'use client';

import { supabase } from '@/lib/auth';
import { tusUpload } from '@/lib/liveRecorder';

async function post(url: string, body: unknown) {
  const token = supabase ? (await supabase.auth.getSession()).data.session?.access_token : undefined;
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error ?? `HTTP ${res.status}`);
  return j;
}

/** Upload a browser recording and publish it as the replay of its live. */
export async function uploadRecording(sessionId: string, blob: Blob, title: string | undefined, onPct: (n: number) => void) {
  const j = await post('/api/live/recording', { sessionId, size: blob.size, title });
  if (!j.uploadUrl) throw new Error('uploadUrl');
  await tusUpload(j.uploadUrl, blob, (p) => onPct(Math.round(p * 100)));
  await post('/api/live/end', { sessionId, action: 'save' });
}
