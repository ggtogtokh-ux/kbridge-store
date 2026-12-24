'use client';

import { useCallback, useEffect, useRef } from 'react';

/**
 * Phones: the "back" button / swipe closes an open window (cart, sheet, form) instead of leaving the page.
 * Returns the function the window's own close buttons should call.
 */
export function useBackClose(open: boolean, close: () => void) {
  const fn = useRef(close);
  useEffect(() => { fn.current = close; });
  const mark = useRef('');

  useEffect(() => {
    if (!open) return;
    if (!mark.current || window.history.state?.kbWin !== mark.current) {
      mark.current = `w${Date.now()}${Math.random()}`;
      window.history.pushState({ ...window.history.state, kbWin: mark.current }, '');
    }
    const mine = mark.current;
    const onPop = () => { if (window.history.state?.kbWin !== mine) fn.current(); };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [open]);

  return useCallback(() => {
    // take our entry off the history; popstate then closes the window
    if (mark.current && window.history.state?.kbWin === mark.current) window.history.back();
    else fn.current();
  }, []);
}
