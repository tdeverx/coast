/**
 * The pictures one browser keeps, up to a size its owner sets. It lives in the service worker, which stops whenever the
 * browser likes, so what is known of each picture is written down beside them.
 */
import { keepable, keptArtworkSeconds } from './kept-artwork';

type Kept = { bytes: number; came: number; used: number };
type Notes = { limit: number; who?: string; pictures: Record<string, Kept> };
export type Store = Pick<Cache, 'match' | 'put' | 'delete' | 'keys'>;
type Work = { store: () => Promise<Store>; load?: (request: Request) => Promise<Response>; now?: () => number };

export const mebibyte = 1024 ** 2;
export const defaultLimit = 500 * mebibyte;
const notesAt = '/coast-kept-pictures';
/** Full, it lets go of a little more than it has to, so not every new picture sends an old one away. */
const room = 0.9;

export const isKept = (request: Pick<Request, 'method' | 'mode' | 'url'>, origin: string) => {
  const url = new URL(request.url);
  return request.method === 'GET' && request.mode !== 'navigate' && url.origin === origin && keepable(url.pathname, url.searchParams);
};

export function createKeptPictures({ store, load = request => fetch(request, { cache: 'no-store' }), now = Date.now }: Work) {
  let opened: Promise<{ store: Store; notes: Notes }> | undefined;
  let writing: Promise<unknown> = Promise.resolve();
  const open = () => opened ??= (async () => {
    const at = await store();
    const read = await at.match(notesAt).then(found => found?.json() as Promise<Notes> | undefined).catch(() => undefined);
    return { store: at, notes: read ?? { limit: defaultLimit, pictures: {} } };
  })().catch(error => { opened = undefined; throw error; });
  /** One change after another, so the notes and the pictures agree. */
  const change = <T>(work: (all: { store: Store; notes: Notes }) => Promise<T>) => {
    const done = writing.then(open).then(work);
    writing = done.catch(() => {});
    return done;
  };
  const write = ({ store: at, notes }: { store: Store; notes: Notes }) => at.put(notesAt, new Response(JSON.stringify(notes), { headers: { 'Content-Type': 'application/json' } }));
  async function fit({ store: at, notes }: { store: Store; notes: Notes }) {
    const all = Object.entries(notes.pictures);
    let bytes = all.reduce((sum, [, one]) => sum + one.bytes, 0);
    if (bytes <= notes.limit) return;
    for (const [url, one] of all.sort(([, a], [, b]) => a.used - b.used)) {
      if (bytes <= notes.limit * room) break;
      await at.delete(url);
      delete notes.pictures[url];
      bytes -= one.bytes;
    }
  }
  async function clear({ store: at, notes }: { store: Store; notes: Notes }) {
    for (const { url } of await at.keys()) if (new URL(url).pathname !== notesAt) await at.delete(url);
    notes.pictures = {};
  }

  /** Marks what was looked at. Written down with the next change, or a while later. */
  let looked: ReturnType<typeof setTimeout> | undefined;
  const look = () => new Promise<void>(resolve => { if (looked) return resolve(); looked = setTimeout(() => { looked = undefined; void change(write).then(() => resolve(), () => resolve()); }, 2000); });

  async function keep(url: string, response: Response) {
    const since = epoch, body = await response.blob();
    await change(async all => {
      // Emptied while it was on its way: it belongs to whoever was here before.
      if (since !== epoch || body.size > all.notes.limit) return;
      await all.store.put(url, new Response(body, { headers: { 'Content-Type': response.headers.get('Content-Type') ?? '', 'X-Content-Type-Options': 'nosniff' } }));
      all.notes.pictures[url] = { bytes: body.size, came: now(), used: now() };
      await fit(all);
      await write(all);
    });
  }
  /** Only what the server itself says may be kept: it knows whether the address names one version for good. */
  const may = (response: Response) => response.status === 200 && !response.redirected && !!response.headers.get('Cache-Control')?.includes('immutable');
  let epoch = 0;

  return {
    ready: () => open().then(() => {}, () => {}),
    /** The picture, kept or fetched. `later` is what is left to do once the page has it. */
    async answer(request: Request, later: (work: Promise<unknown>) => void): Promise<Response> {
      const { url } = request, all = await open().catch(() => undefined);
      const known = all?.notes.pictures[url], found = known && await all.store.match(url).catch(() => undefined);
      if (known && found) {
        known.used = now();
        later(look());
        // The address names one version of the picture, so an old one is shown at once and only looked after behind it.
        if (now() - known.came > keptArtworkSeconds * 1000) later(load(new Request(url)).then(async fresh => {
          if (may(fresh)) await keep(url, fresh);
          else if ([401, 403, 404, 410].includes(fresh.status)) await change(async again => { await again.store.delete(url); delete again.notes.pictures[url]; await write(again); });
        }).catch(() => {}));
        return found;
      }
      const response = await load(request);
      if (all && all.notes.limit > 0 && may(response)) later(keep(url, response.clone()).catch(() => {}));
      return response;
    },
    /** What the page says: how much may be kept, and for whom. Someone else starts with nothing. */
    set: ({ limit, who }: { limit: number; who: string }) => change(async all => {
      if (all.notes.who === who && all.notes.limit === limit) return;
      if (all.notes.who !== undefined && all.notes.who !== who) { epoch++; await clear(all); }
      Object.assign(all.notes, { limit, who });
      await fit(all);
      await write(all);
    }),
    empty: () => { epoch++; return change(async all => { await clear(all); await write(all); }); },
  };
}
