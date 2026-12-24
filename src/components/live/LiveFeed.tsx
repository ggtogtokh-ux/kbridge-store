'use client';

import { useEffect, useRef, useState } from 'react';
import { useT } from '@/lib/tx';
import { useRouter } from 'next/navigation';
import { ChevronUp } from 'lucide-react';
import { type LiveSession, type Product } from '@/lib/catalog';
import { fetchLiveNow } from '@/lib/liveSessions';
import { loadLiveItems } from '@/lib/liveItems';
import { followedFirst, loadFollowedIds } from '@/lib/follows';
import { useI18n } from '@/lib/i18n';
import LiveRoom from './LiveRoom';

/**
 * TikTok-style full-screen vertical feed of live sessions for phones.
 * Swipe up/down to move between lives; only the slide on screen is connected.
 */
export default function LiveFeed({ initial, initialItems }: { initial: LiveSession; initialItems: Product[] }) {
  const router = useRouter();
  const { pick } = useI18n();
  const x = useT();
  const [list, setList] = useState<LiveSession[]>([initial]);
  const [active, setActive] = useState(0);
  const [itemsById, setItemsById] = useState<Record<string, Product[]>>({ [initial.id]: initialItems });
  const [hint, setHint] = useState(true);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);

  // keep the initial slide's products in sync (they load after first render)
  useEffect(() => {
    setItemsById((m) => ({ ...m, [initial.id]: initialItems }));
  }, [initial.id, initialItems]);

  // other live sessions to swipe to
  useEffect(() => {
    let alive = true;
    const load = () =>
      Promise.all([fetchLiveNow(), loadFollowedIds()]).then(([rows, followed]) => {
        if (!alive) return;
        setList((cur) => {
          const ids = new Set(cur.map((l) => l.id));
          const add = followedFirst(rows.filter((r) => !ids.has(r.id)), followed, (r) => r.storeId);
          return add.length ? [...cur, ...add] : cur;
        });
      });
    load();
    const id = setInterval(load, 30000);
    return () => { alive = false; clearInterval(id); };
  }, []);

  // lock page scroll behind the feed
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const t = setTimeout(() => setHint(false), 4000);
    return () => { document.body.style.overflow = prev; clearTimeout(t); };
  }, []);

  // which slide is on screen
  useEffect(() => {
    const root = scrollerRef.current;
    if (!root) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.index));
        }
      },
      { root, threshold: 0.6 },
    );
    slideRefs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, [list.length]);

  // load products + keep the URL in sync with the slide on screen
  useEffect(() => {
    const l = list[active];
    if (!l) return;
    if (window.location.pathname !== `/live/${l.id}`) window.history.replaceState(null, '', `/live/${l.id}`);
    if (!itemsById[l.id]) {
      loadLiveItems(l.productIds).then((items) => setItemsById((m) => ({ ...m, [l.id]: items })));
    }
    if (active > 0) setHint(false);
  }, [active, list, itemsById]);

  return (
    <div
      ref={scrollerRef}
      className="fixed inset-0 z-[60] bg-black overflow-y-scroll snap-y snap-mandatory no-scrollbar overscroll-none"
      style={{ height: '100dvh' }}
    >
      {list.map((l, i) => (
        <div
          key={l.id}
          data-index={i}
          ref={(el) => { slideRefs.current[i] = el; }}
          className="relative w-full snap-start snap-always"
          style={{ height: '100dvh' }}
        >
          {Math.abs(i - active) === 0 ? (
            <LiveRoom
              live={l}
              items={itemsById[l.id] ?? []}
              others={[]}
              immersive
              onClose={() => router.push('/live')}
            />
          ) : (
            <div className="absolute inset-0">
              <img src={l.img} alt="" className="w-full h-full object-cover opacity-60" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
              <p className="absolute bottom-24 left-4 right-4 text-ivory display text-2xl">{pick(l.title)}</p>
            </div>
          )}
        </div>
      ))}

      {hint && list.length > 1 && active === 0 && (
        <div className="fixed left-1/2 -translate-x-1/2 bottom-[calc(env(safe-area-inset-bottom)+190px)] z-[61] pointer-events-none flex flex-col items-center text-ivory/90 animate-bounce">
          <ChevronUp size={22} />
          <span className="text-[11px] bg-black/40 rounded-full px-2.5 py-1">{x.live.swipe}</span>
        </div>
      )}
    </div>
  );
}
