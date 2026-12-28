// Every list someone made, the one changed last first. Asked for once, by whichever page shows them. No looks in here.
import type { ListsAnswer } from '#lib/list-pages.js';
import { api } from '#lib/ui/client.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import { Cards } from '../library/cards.svelte';
import { kept } from '../library/shelf.svelte';

export class Lists {
  all = $state.raw<ListsAnswer['lists']>(); failed = $state(false);
  readonly cards = new Cards<ShelfItem>('lists/cards', ({ entryId }) => entryId);
  #gone = new AbortController();
  load = async () => { this.failed = false; try { this.all = (await api<ListsAnswer>('lists/rows', undefined, 'GET', { signal: this.#gone.signal })).lists; } catch { if (!this.#gone.signal.aborted) this.failed = true; } };
  stop = () => { this.#gone.abort(); this.cards.stop(); };
}
export const listsOf = (who: string) => kept('lists', who, () => new Lists());
