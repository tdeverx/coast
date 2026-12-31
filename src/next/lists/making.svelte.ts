// The list that is being made, or changed, while someone looks around: what is in it, in which order. A new one is only here until it is made, and with one that is there each change is kept at once.
import type { ListAnswer, ListLayout } from '#lib/list-pages.js';
import { api, change } from '#lib/ui/client.js';
import { Cards } from '../library/cards.svelte';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import { told } from '../notes/told';
import type { Shown } from '../titles';

export type Entry = { id: string; work: string; name: string; line?: string; art?: string };
export const entryOf = (work: string, { name, line, wide, tall }: Pick<Shown, 'name'> & Partial<Pick<Shown, 'line' | 'wide' | 'tall'>>): Entry => ({ id: crypto.randomUUID(), work, name, line, art: wide || tall || undefined });
/** `to`: which place, counted from 0. */
export function moved<Item>(all: readonly Item[], from: number, to: number): Item[] {
  const next = [...all], [one] = next.splice(from, 1);
  if (one !== undefined) next.splice(Math.max(0, Math.min(next.length, to)), 0, one);
  return next;
}

class Making {
  /** Set by the shell: brings it up in the sidebar, and puts that away. */
  show?: () => void;
  hide?: () => void;
  /** Someone left the sidebar to choose, on a screen that has no room for both. */
  #out = false;
  choose = () => { this.#out = true; this.hide?.(); };
  /** Whether it stands in the sidebar. Put away, one that is there already is done, and a new one waits at the foot of the page as long as there is something in it. */
  shown = $state(false);
  beside(is: boolean) { this.shown = is; if (is) this.#out = false; else if (this.on && !this.#out && (this.id || !this.entries.length)) this.stop(); }
  /** A press on a card puts it in, or takes it out. */
  on = $state(false);
  /** The one that is there already. */
  id = $state<string>();
  name = $state('');
  /** What it is about, in someone's own words. */
  story = $state('');
  layout = $state<ListLayout>('letters');
  playlist = $state(false);
  entries = $state.raw<Entry[]>([]);
  loading = $state(false);
  failed = $state(false);
  busy = $state(false);
  /** The pictures of what was in it before. */
  cards = $state.raw(new Cards<ShelfItem>('lists/cards', ({ entryId }) => entryId));
  #last: Promise<unknown> = Promise.resolve();
  /** What someone just put in has an id of its own until the server gave it one. What still waits to be sent keeps the ones it was made with. */
  #ids = new Map<string, string>();
  #turn = 0;

  has = (work: string) => this.entries.some((one) => one.work === work);
  #clear() { this.#turn += 1; this.cards.stop(); this.cards = new Cards<ShelfItem>('lists/cards', ({ entryId }) => entryId); this.id = undefined; this.name = this.story = ''; this.layout = 'letters'; this.playlist = this.loading = this.failed = this.busy = false; this.entries = []; this.#ids = new Map(); }
  /** A new one. Whatever was in one that is not made yet stays, and this comes to it. */
  begin = (entries: Entry[] = []) => {
    if (!this.on || this.id) this.#clear();
    this.on = true;
    for (const one of entries) if (!this.has(one.work)) this.entries = [...this.entries, one];
    this.show?.();
  };
  edit = async (id: string) => {
    if (this.on && this.id === id) return this.show?.();
    this.#clear();
    this.on = true; this.id = id;
    this.show?.();
    await this.read();
  };
  read = async () => {
    const { id } = this, turn = this.#turn;
    if (!id) return;
    this.loading = !this.entries.length; this.failed = false;
    try {
      const { list, titles } = await api<ListAnswer>(`lists/${id}/whole`, undefined, 'GET');
      if (turn !== this.#turn) return;
      this.name = list.name; this.story = list.description ?? ''; this.layout = list.layout; this.playlist = list.playlist;
      this.entries = titles.map(({ id, work, name, year }) => ({ id, work, name, line: year ? String(year) : undefined }));
    } catch { if (turn === this.#turn) this.failed = true; }
    finally { if (turn === this.#turn) this.loading = false; }
  };
  /** Done with it. One that is not made yet is gone then. */
  stop = () => { this.on = this.#out = false; this.hide?.(); this.#clear(); };

  /** One after the other. What did not work is said, and what the server has comes back. */
  #keep(send: () => Promise<unknown>) {
    const turn = this.#turn;
    this.#last = this.#last.then(send).catch((cause) => { told.failed('Your list', cause); if (turn === this.#turn) void this.read(); });
  }
  #arranged() {
    const { id } = this, ids = this.#ids, entries = this.entries.map(({ id }) => id);
    if (id) this.#keep(() => change(`lists/${id}/arrange`, { entries: entries.map((one) => ({ id: ids.get(one) ?? one })) }));
  }

  flip = (work: string, title: Shown) => { const had = this.entries.findLast((one) => one.work === work); if (had) this.take(had.id); else this.put(entryOf(work, title)); };
  put(one: Entry) {
    const { id } = this, ids = this.#ids;
    this.entries = [...this.entries, one];
    if (!id) return;
    this.#keep(async () => { const { entryId } = await change<{ entryId: string }>(`lists/${id}/items`, { mediaId: one.work }); ids.set(one.id, entryId); });
  }
  take(entry: string) {
    const { id } = this, ids = this.#ids;
    this.entries = this.entries.filter((one) => one.id !== entry);
    if (id) this.#keep(() => change(`lists/${id}/items`, { entryId: ids.get(entry) ?? entry }, 'DELETE'));
  }
  /** Where it stands, and among how many. */
  among = (entry: Entry) => ({ at: this.entries.findIndex(({ id }) => id === entry.id), of: this.entries.length });
  move(entry: Entry, to: number) {
    const { at, of } = this.among(entry), next = Math.max(0, Math.min(of - 1, to));
    if (at < 0 || next === at) return;
    this.entries = moved(this.entries, at, next);
    this.#arranged();
  }

  called(name: string) { const { id } = this, to = name.trim(); if (!to) return; this.name = to; if (id) this.#keep(() => change(`lists/${id}`, { name: to }, 'PATCH')); }
  /** Without words it says nothing about itself any more. */
  says(story: string) { const { id, name } = this, to = story.trim(); this.story = to; if (id) this.#keep(() => change(`lists/${id}`, { name, description: to || null }, 'PATCH')); }
  shows(layout: ListLayout) { const { id, name } = this; if (this.layout === layout) return; this.layout = layout; if (id) this.#keep(() => change(`lists/${id}`, { name, layout }, 'PATCH')); }

  /** Makes the new one, and says which it is. */
  make = async (): Promise<string | undefined> => {
    const name = this.name.trim();
    if (this.id || this.busy || !name) return;
    this.busy = true;
    try {
      const { playlist, layout, entries } = this, description = this.story.trim() || undefined;
      const { id } = await change<{ id: string }>('lists', { name, description, playlist, layout, mediaIds: entries.map(({ work }) => work) });
      told.say({ icon: 'list', title: `${name} is there`, line: entries.length === 1 ? entries[0]!.name : `${entries.length} titles` });
      this.stop();
      return id;
    } catch (cause) { told.failed('Your list', cause); } finally { this.busy = false; }
  };
  remove = async () => {
    const { id, name } = this;
    if (!id || this.busy) return false;
    this.busy = true;
    try { await this.#last; await change(`lists/${id}`, undefined, 'DELETE'); told.say({ icon: 'trash', title: `${name} is gone` }); this.stop(); return true; }
    catch (cause) { told.failed('Your list', cause); return false; } finally { this.busy = false; }
  };
}
/** One for the whole interface: any card can go into it. */
export const making = new Making();
