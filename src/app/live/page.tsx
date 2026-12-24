'use client';

import { useEffect, useState } from 'react';
import { type LiveSession } from '@/lib/catalog';
import LiveGrid from '@/components/live/LiveGrid';
import LiveCard from '@/components/ui/LiveCard';
import SignupPromo from '@/components/ui/SignupPromo';
import UpcomingLives from '@/components/live/UpcomingLives';
import { supabase } from '@/lib/auth';
import { mapLiveRow, withHosts } from '@/lib/liveSessions';
import { followedFirst, useFollowedIds } from '@/lib/follows';
import { useT } from '@/lib/tx';

export default function LivePage() {
  const x = useT();
  const [lives, setLives] = useState<LiveSession[]>([]);
  const [loaded, setLoaded] = useState(false);
  const followed = useFollowedIds();

  useEffect(() => {
    if (!supabase) { setLoaded(true); return; }
    let alive = true;
    const load = () => {
      const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
      supabase!
        .from('live_sessions')
        .select('*')
        .in('status', ['live', 'replay'])
        .gte('created_at', cutoff)
        .order('created_at', { ascending: false })
        .limit(60)
        .then(({ data, error }) => {
          if (!alive) return;
          if (error) console.error('[LivePage]', error.message);
          withHosts(((data ?? []) as Record<string, unknown>[]).map(mapLiveRow)).then((l) => {
            if (!alive) return;
            setLives(l);
            setLoaded(true);
          });
        });
    };
    load();
    const id = setInterval(load, 30000);
    return () => { alive = false; clearInterval(id); };
  }, []);

  const now = lives.filter((l) => l.status === 'live' && l.streamUrl);
  const replays = followedFirst(lives.filter((l) => l.status === 'replay' && l.hasReplay), followed, (l) => l.storeId).slice(0, 12);

  return (
    <div className="bg-[#111] text-ivory min-h-screen pb-16">
      <div className="max-w-[1400px] mx-auto px-4 md:px-8 pt-1 md:pt-6">
        <SignupPromo className="mt-3 mb-1" />
        {loaded ? (
          <LiveGrid lives={now} />
        ) : (
          <div className="py-32 flex justify-center">
            <span className="w-7 h-7 border-2 border-ivory/15 border-t-ivory rounded-full animate-spin" />
          </div>
        )}

        <UpcomingLives dark className="mt-10" />

        {replays.length > 0 && (
          <section className="mt-14">
            <h2 className="text-[17px] font-bold mb-3">{x.live.replay}</h2>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
              {replays.map((l) => <LiveCard key={l.id} live={l} />)}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
