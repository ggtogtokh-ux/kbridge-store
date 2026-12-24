'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/auth';
import { useFollowedIds } from '@/lib/follows';
import { letterAvatar } from '@/lib/liveSessions';
import { useT } from '@/lib/tx';

type Row = { id: string; name: string; logo_url?: string | null; avatar_url?: string | null; is_active?: boolean | null };

/** Row of the stores you follow. Hidden when signed out or following nobody. */
export default function FollowedStores() {
  const x = useT();
  const ids = useFollowedIds();
  const [stores, setStores] = useState<Row[]>([]);

  useEffect(() => {
    if (!supabase || !ids.size) return;
    let alive = true;
    supabase.from('stores').select('*').in('id', [...ids]).then(({ data }) => {
      if (alive) setStores(((data ?? []) as Row[]).filter((s) => s.is_active !== false));
    });
    return () => { alive = false; };
  }, [ids]);

  const shown = stores.filter((s) => ids.has(s.id));
  if (!shown.length) return null;

  return (
    <section>
      <h2 className="text-[15px] font-bold mb-2.5">{x.follow.stores} <span className="text-[12px] font-normal text-stone">{shown.length}</span></h2>
      <div className="flex gap-3.5 overflow-x-auto no-scrollbar -mx-4 px-4 md:mx-0 md:px-0">
        {shown.map((s) => (
          <Link key={s.id} href={`/stores/${s.id}`} className="shrink-0 w-[68px] flex flex-col items-center gap-1.5">
            <img src={s.logo_url || s.avatar_url || letterAvatar(s.name)} alt="" className="w-[60px] h-[60px] rounded-full object-cover bg-sand border border-line" />
            <span className="text-[11.5px] truncate w-full text-center">{s.name}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
