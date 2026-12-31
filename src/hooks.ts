import type { Reroute } from '@sveltejs/kit/hooks';
import { arrivalPath, CLASSIC_MARK, inClassic, INTERFACE_PROBE, nextPath } from '#lib/interface.js';

/** Addresses stay the same in both interfaces. Only the files that answer them differ. */
export const reroute: Reroute = async ({ url, fetch }) => {
  const door = arrivalPath(url.pathname), to = door ?? nextPath(url.pathname);
  if (!to) return;
  const classic = typeof document === 'undefined'
    ? await fetch(INTERFACE_PROBE + (door ? '?door' : '')).then(response => response.text()) === 'classic'
    : inClassic(document.documentElement.getAttribute(CLASSIC_MARK), !!door);
  if (!classic) return to;
};
