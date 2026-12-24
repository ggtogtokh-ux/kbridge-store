'use client';

import { useCallback, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';

/**
 * Lives start WITH sound. Browsers refuse sound on a page nobody has touched yet (a link opened
 * straight from another app): then the picture plays silently and the first touch anywhere turns it on.
 */
export function playWithSound(v: HTMLVideoElement, muted: boolean, onBlocked?: () => void) {
  v.muted = muted;
  v.play().catch((e: unknown) => {
    if (muted || (e as DOMException)?.name !== 'NotAllowedError') return;
    v.muted = true;
    v.play().catch(() => {});
    onBlocked?.();
  });
}

/** What the viewer last chose with the speaker button; carries over to the next live. */
let choice: boolean | null = null;

/** `quiet`: start silent (the seller's own live — the sound would echo into the microphone). */
export function useLiveSound(quiet: boolean) {
  const [picked, setPicked] = useState<boolean | null>(choice);
  const [blocked, setBlocked] = useState(false);
  const wantMuted = picked ?? quiet;
  const waiting = blocked && !wantMuted;

  const onBlocked = useCallback(() => setBlocked(true), []);
  const toggle = () => {
    if (waiting) { setBlocked(false); return; }
    choice = !wantMuted;
    setPicked(choice);
    setBlocked(false);
  };

  useEffect(() => {
    if (!waiting) return;
    const on = (e: Event) => {
      if (e.target instanceof Element && e.target.closest('[data-sound]')) return; // the button does it itself
      flushSync(() => setBlocked(false)); // must start inside the touch itself, or iPhone refuses again
    };
    const kinds = ['touchend', 'click', 'keydown'] as const;
    kinds.forEach((k) => document.addEventListener(k, on, true));
    return () => kinds.forEach((k) => document.removeEventListener(k, on, true));
  }, [waiting]);

  return { muted: wantMuted || blocked, waiting, toggle, onBlocked };
}
