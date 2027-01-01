// What someone has seen to the end and can put in their mix, page by page, and the search through all of it in the header of the sidebar. No looks in here.
import type { MediaView } from '#lib/ui/types.js';
import type { Finder } from '../search/finder';
import { own } from './own.svelte';

export class Adding {
  items = $state.raw<MediaView[]>();
  more = $state(false);
  failed = $state(false);
  #page = 0;
  #busy = false;
  next = async () => {
    if (this.#busy) return;
    this.#busy = true;
    try { const { items, more } = await own.choices(this.#page + 1); this.#page += 1; this.items = [...(this.items ?? []), ...items.filter(({ id }) => !this.items?.some((one) => one.id === id))]; this.more = more; this.failed = false; }
    catch { this.failed = true; this.more = false; } finally { this.#busy = false; }
  };
}
export const flips = (id: string) => void (own.has.has(id) ? own.remove(id) : own.add(id));

/** Coast's search, for only what they have seen. */
export class Finds implements Finder {
  readonly label = 'Search what you have seen'; readonly about = 'What you have seen'; readonly holds = 'In your mix';
  finding = $state(false);
  found = $state.raw<MediaView[]>();
  failed = $state(false);
  look = async (query: string, signal: AbortSignal) => {
    try { const { items } = await own.choices(1, query, signal); if (!signal.aborted) { this.found = items; this.failed = false; } }
    catch { if (!signal.aborted) this.failed = true; }
  };
  clear = () => { this.found = undefined; };
  has: Finder['has'] = ({ id }) => own.has.has(id);
  pick: Finder['pick'] = ({ id }, name) => { const was = own.has.has(id); flips(id); return was ? `${name} is out` : `${name} is in`; };
}
