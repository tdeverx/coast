// The cards of a long list, asked for when they come near and sixty at a time. What was asked for once stays.
import { api } from '#lib/ui/client.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import type { MediaView } from '#lib/ui/types.js';

/** As many as the server gives at once. */
const MOST = 60;
export class Cards<Item extends ShelfItem = MediaView> {
  /** `null`: it is gone. */
  #all = $state.raw<Record<string, Item | null>>({});
  failed = $state(false);
  #going = new Set<string>();
  #waits: string[] = [];
  #gone = new AbortController();
  /** `path`: where they are asked for. `key`: what each is asked for by. */
  constructor(readonly path = 'library/cards', readonly key: (item: Item) => string | undefined = ({ id }) => id) {}
  at = (id: string) => this.#all[id] ?? undefined;
  of = (ids: readonly string[]) => ids.flatMap((id) => this.#all[id] ?? []);
  has = (ids: readonly string[]) => ids.every((id) => id in this.#all);
  /** `after`: what comes after them, so that a few small groups do not each ask on their own. */
  want(ids: readonly string[], after: readonly string[] = []) {
    const open = (id: string) => !(id in this.#all) && !this.#going.has(id), need = ids.filter(open);
    if (!need.length) return;
    const more = need.length % MOST ? after.filter(open).slice(0, MOST - (need.length % MOST)) : [];
    for (const id of new Set([...need, ...more])) { this.#going.add(id); this.#waits.push(id); }
    queueMicrotask(this.#send);
  }
  #send = () => { while (this.#waits.length) void this.#ask(this.#waits.splice(0, MOST)); };
  async #ask(ids: string[]) {
    try {
      const { items } = await api<{ items: Item[] }>(`${this.path}?ids=${ids.join(',')}`, undefined, 'GET', { signal: this.#gone.signal });
      this.#all = { ...this.#all, ...Object.fromEntries(ids.map((id) => [id, null])), ...Object.fromEntries(items.map((item) => [this.key(item) ?? item.id, item])) };
      this.failed = false;
    } catch { if (!this.#gone.signal.aborted) this.failed = true; } finally { for (const id of ids) this.#going.delete(id); }
  }
  stop() { this.#gone.abort(); }
}
