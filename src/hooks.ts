import type { Reroute } from '@sveltejs/kit/hooks';
import { hintsNext, INTERFACE_PROBE, nextPath } from '#lib/interface.js';

/** Addresses stay the same in both interfaces. Only the files that answer them differ. */
export const reroute: Reroute = async ({ url, fetch }) => {
  const to = nextPath(url.pathname);
  if (!to) return;
  const next = typeof document === 'undefined'
    ? await fetch(INTERFACE_PROBE).then(response => response.text()) === 'next'
    : hintsNext(document.cookie);
  if (next) return to;
};
