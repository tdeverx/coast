// What was on the whole screen goes along to the next page, which starts with it and lets it go. So going in looks like one movement, also when the page is loaded anew for someone else.
import type { WhoIsThere } from '#lib/server/auth/arrival.server.js';

export type Handoff = { art?: string; who?: WhoIsThere };
const key = 'coast:arriving', lasts = 30_000;
export function handOver(what: Handoff) { try { sessionStorage.setItem(key, JSON.stringify({ ...what, at: Date.now() })); } catch { /* Then the page is simply there. */ } }
/** Only once, and not one that was left behind. */
export function takeOver(): Handoff | undefined {
  try {
    const kept = sessionStorage.getItem(key);
    sessionStorage.removeItem(key);
    const { at, ...what } = JSON.parse(kept ?? '{}') as Handoff & { at?: number };
    return at && Date.now() - at < lasts ? what : undefined;
  } catch { return; }
}
