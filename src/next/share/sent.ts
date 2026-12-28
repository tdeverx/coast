// Someone who has Coast opened a friend's link, and goes on to the title's own page. That page says who sent it, once.
const key = 'coast:sent', lasts = 30_000;
export function leaveSent(work: string) { try { sessionStorage.setItem(key, JSON.stringify({ work, at: Date.now() })); } catch { /* Then it only stands in Activity. */ } }
/** Which title it was. Only once, and not one that was left behind. */
export function takeSent(): string | undefined {
  try {
    const { work, at } = JSON.parse(sessionStorage.getItem(key) ?? '{}') as { work?: string; at?: number };
    sessionStorage.removeItem(key);
    return at && Date.now() - at < lasts ? work : undefined;
  } catch { return; }
}
