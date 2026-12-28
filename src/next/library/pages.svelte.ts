// A list of Coast's server that comes in pages: the first once it is shown, each next one when its end is near.
import { untrack } from 'svelte';
import { api, ApiError } from '#lib/ui/client.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import type { List } from './lists';

type Answer = { items: ShelfItem[]; page: number; pages: number; total: number; failure?: string };
export class Pages {
  items = $state.raw<ShelfItem[]>([]);
  busy = $state(false);
  /** Asked at least once, so nothing in it means there is nothing. */
  known = $state(false);
  failed = $state(false);
  /** How many there are in all, as far as the server says. */
  total = $state(0);
  #page = 0;
  #pages = $state(1);
  #going?: AbortController;
  constructor(readonly list: List) {}
  get left() { return this.known && !this.busy && !this.failed && this.items.length > 0 && this.#page < this.#pages; }
  async #ask(page: number) {
    this.#going?.abort();
    const going = this.#going = new AbortController();
    this.busy = true; this.failed = false;
    try {
      for (let next = page; ; next = this.#page + 1) {
        const answer = await api<Answer>(this.list.path(next), undefined, 'GET', { signal: going.signal });
        if (going.signal.aborted) return;
        if (answer.failure && !answer.items.length) throw new Error(answer.failure);
        // What moved up a page while this one was read is not there twice.
        const before = next > 1 ? this.items : [], there = new Set(before.map(({ id }) => id)), found = answer.items.filter(({ id }) => !there.has(id) && there.add(id));
        this.items = [...before, ...found];
        // The server may pass over pages with nothing to show, and says how far it got. An answer that adds nothing is not the end while there is more.
        this.#page = Math.max(next, answer.page); this.#pages = answer.pages; this.total = answer.total;
        if (found.length || this.#page >= this.#pages) break;
      }
      this.known = true;
    } catch (cause) {
      if (going.signal.aborted) return;
      // What someone may not have is simply not there.
      if (cause instanceof ApiError && [403, 404].includes(cause.status)) this.known = true; else this.failed = true;
    } finally { if (this.#going === going) this.busy = false; }
  }
  /** Only its start was read, so reading that again moves nobody. */
  get short() { return this.#page <= 1; }
  first = () => this.#ask(1);
  more = () => { if (this.left) void this.#ask(this.#page + 1); };
  again = () => this.#ask(this.#page + 1);
  stop = () => { if (this.busy) this.#going?.abort(); };
}

/** The lists someone looked at last, so going back to one finds it as long as it was. */
const last = new Map<string, { pages: Pages; of: string }>();
/** `of`: who looks and what they did so far. After a change it is read anew. */
export function pagesOf(list: List, of: string): Pages {
  const found = last.get(list.id);
  last.delete(list.id);
  const pages = found?.of === of && found.pages.known ? found.pages : new Pages(list);
  last.set(list.id, { pages, of });
  if (last.size > 8) last.delete(last.keys().next().value!);
  return pages;
}

/** A list for as long as something shows it: read once, and read anew after a change while nobody went on in it. Another list takes its place, and `of` still has the one before while that goes. */
export function showing(list: () => List, revision: () => string) {
  const had = new Map<string, Pages>();
  const pages = $derived.by(() => { const which = list(), now = untrack(() => pagesOf(which, revision())); had.set(which.id, now); return now; });
  $effect(() => { const mine = pages; if (!untrack(() => mine.known)) void mine.first(); return () => mine.stop(); });
  let seen = untrack(revision);
  $effect(() => { const now = revision(); untrack(() => { if (now !== seen && pages.known && pages.short) void pages.first(); seen = now; }); });
  return { get pages() { return pages; }, of: (id: string) => had.get(id)?.items ?? [] };
}
