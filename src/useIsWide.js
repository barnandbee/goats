import { useSyncExternalStore } from 'react';

// True on computer-sized windows, which get the top menu and side-by-side panels.
const wideQuery = typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)') : null;
const subscribeWide = (cb) => { wideQuery.addEventListener('change', cb); return () => wideQuery.removeEventListener('change', cb); };
export const useIsWide = () => useSyncExternalStore(subscribeWide, () => wideQuery.matches);
