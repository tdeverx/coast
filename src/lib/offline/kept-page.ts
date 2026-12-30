/**
 * The page Coast opens with when it can't be reached. The service worker keeps it with every file it needs, under an
 * address of its own: the browser fetches the app's own files past the service worker, and the page names its files from
 * where it stands. It is the same for everyone and is asked for without a sign-in, so it holds nothing of anybody.
 */
export const offlineRoom = '/offline/';
/** To the page `/offline/` is where Coast begins, so its own address is one further in. */
const page = `${offlineRoom}offline`, data = '/__data.json';
/** What the build wrote down that it needs. See scripts/offline-files.ts. */
export const offlineList = '/_app/offline.json';

type Store = Pick<Cache, 'match' | 'put' | 'delete' | 'keys'>;
type Work = { store: () => Promise<Store>; load?: (address: string, options: RequestInit) => Promise<Response> };
const kept = (file: string) => `${offlineRoom}${file}`;

/** Where someone wanted to go, behind the #, so it never reaches a server. */
export const offlineFor = (address: URL) => `${page}#${address.pathname}${address.search}`;
/** A server that is restarting often stands behind one that is not, and that one says so. Coast's own answers name themselves. */
export const isAway = (response: Pick<Response, 'status' | 'headers'>) => [502, 503, 504].includes(response.status) && !response.headers.has('x-coast-request-id');

export function createKeptPage({ store, load = (address, options) => fetch(address, options) }: Work) {
  const plain = async (address: string, cache: RequestCache = 'default') => {
    const response = await load(address, { credentials: 'omit', cache });
    if (!response.ok || response.redirected) throw new Error('not to be had');
    return response;
  };
  let going: Promise<void> | undefined;
  async function refresh() {
    const list = await plain(offlineList, 'no-store').then(response => response.text()), at = await store();
    if (await at.match(offlineList).then(known => known?.text()) === list && await at.match(page)) return;
    const files = JSON.parse(list) as string[];
    // All of it, or the one from before stays.
    const [html, says, ...parts] = await Promise.all([plain('/offline', 'no-store'), plain(`/offline${data}`, 'no-store'), ...files.map(file => plain(`/${file}`))]);
    await Promise.all(parts.map((part, index) => at.put(kept(files[index]!), part)));
    await at.put(page + data, says!);
    await at.put(page, html!);
    await at.put(offlineList, new Response(list));
    const now = new Set([page, page + data, offlineList, ...files.map(kept)]);
    for (const { url } of await at.keys()) if (!now.has(new URL(url).pathname)) await at.delete(url);
  }
  return {
    /** Looks whether Coast has a newer one. */
    refresh: () => going ??= refresh().finally(() => { going = undefined; }),
    /** The page or one of its files, if it is kept. */
    async answer(address: URL) { return (await store()).match(address.pathname).catch(() => undefined); },
    ready: async () => !!await (await store()).match(page),
  };
}
