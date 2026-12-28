// Titles to choose from in a `Picker`: they are looked up in the library, and what was chosen before is known by its id only.
import { untrack } from 'svelte';
import { api } from '#lib/ui/client.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import { shownOf } from './titles';

type Choice = { value: string; label: string; art?: string };
const get = <T>(path: string) => api<T>(path, undefined, 'GET');
/** What was chosen and is no longer there can still be let go. */
export const withChosen = (all: Choice[], chosen: string[], gone = 'No longer here'): Choice[] => [...all, ...chosen.filter((id) => !all.some(({ value }) => value === id)).map((value) => ({ value, label: gone }))];

export class Finding {
  #titles = $state.raw<Record<string, Choice>>({});
  #found = $state.raw<string[]>([]);
  #looked = $state('');
  busy = $state(false);
  /** It was looked for and isn't there. */
  none = $derived(!!this.#looked && !this.busy && !this.#found.length);
  #keep(items: ShelfItem[]) { this.#titles = { ...this.#titles, ...Object.fromEntries(items.map((item) => { const { id, name, tall } = shownOf(item); return [id, { value: id, label: name, art: tall || undefined }]; })) }; }
  /** Asks what the chosen ones are called. For an effect. One that is no longer there says so. */
  know = (chosen: string[]) => untrack(() => { for (const id of chosen) if (!this.#titles[id]) void get<{ item: ShelfItem }>(`media/${id}`).then(({ item }) => this.#keep([item]), () => {}); });
  /** The chosen ones, and what was found last. */
  options = (chosen: string[]) => withChosen([...new Set([...chosen, ...this.#found])].flatMap((id) => this.#titles[id] ?? []), chosen);
  seek = async (text: string) => {
    if (this.busy || !text.trim() || text.trim() === this.#looked) return;
    this.busy = true; this.#looked = text.trim();
    try { const { items } = await get<{ items: ShelfItem[] }>(`search?${new URLSearchParams({ q: this.#looked, scope: 'library' })}`), fit = items.filter(({ kind }) => kind === 'movie' || kind === 'show').slice(0, 8); this.#keep(fit); this.#found = fit.map(({ id }) => id); } catch { this.#found = []; } finally { this.busy = false; }
  };
}
