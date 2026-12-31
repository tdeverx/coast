// The list that is being made, or changed, while someone looks around: what is in it, in which order and in which chapter. A new one is only here until it is made, and with one that is there each change is kept at once.
import { chaptersOf, type Chapter, type ListAnswer, type ListLayout } from '#lib/list-pages.js';
import { api, change } from '#lib/ui/client.js';
import { Cards } from '../library/cards.svelte';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import { told } from '../notes/told';
import type { Shown } from '../titles';

export type Entry = { id: string; work: string; name: string; line?: string; art?: string; chapter?: string };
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
  chapters = $state.raw<Chapter[]>([]);
  entries = $state.raw<Entry[]>([]);
  /** The chapter that new ones go to. */
  into = $state<string>();
  loading = $state(false);
  failed = $state(false);
  busy = $state(false);
  /** The pictures of what was in it before. */
  cards = $state.raw(new Cards<ShelfItem>('lists/cards', ({ entryId }) => entryId));
  #last: Promise<unknown> = Promise.resolve();
  /** What someone just put in has an id of its own until the server gave it one. What still waits to be sent keeps the ones it was made with. */
  #ids = new Map<string, string>();
  #turn = 0;

  readonly parts = $derived(chaptersOf(this.layout === 'chapters' ? this.chapters : [], this.entries));
  has = (work: string) => this.entries.some((one) => one.work === work);
  #clear() { this.#turn += 1; this.cards.stop(); this.cards = new Cards<ShelfItem>('lists/cards', ({ entryId }) => entryId); this.id = this.into = undefined; this.name = this.story = ''; this.layout = 'letters'; this.playlist = this.loading = this.failed = this.busy = false; this.chapters = []; this.entries = []; this.#ids = new Map(); }
  /** A new one. Whatever was in one that is not made yet stays, and this comes to it. */
  begin = (entries: Entry[] = []) => {
    if (!this.on || this.id) this.#clear();
    this.on = true;
    for (const one of entries) if (!this.has(one.work)) this.entries = [...this.entries, { ...one, chapter: this.into }];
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
      this.name = list.name; this.story = list.description ?? ''; this.layout = list.layout; this.playlist = list.playlist; this.chapters = list.chapters;
      this.entries = titles.map(({ id, work, name, year, chapter }) => ({ id, work, name, line: year ? String(year) : undefined, chapter }));
      if (!this.into || !list.chapters.some((one) => one.id === this.into)) this.into = list.chapters.at(-1)?.id;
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
    const { id, chapters } = this, ids = this.#ids, entries = this.entries.map(({ id, chapter }) => ({ id, chapter }));
    if (id) this.#keep(() => change(`lists/${id}/arrange`, { chapters, entries: entries.map((one) => ({ ...one, id: ids.get(one.id) ?? one.id })) }));
  }
  /** Its order as it stands: chapter by chapter, and what is in none at the end. */
  #set(entries: Entry[]) { this.entries = chaptersOf(this.chapters, entries).flatMap(({ entries }) => entries); }

  flip = (work: string, title: Shown) => { const had = this.entries.findLast((one) => one.work === work); if (had) this.take(had.id); else this.put(entryOf(work, title)); };
  put(one: Entry) {
    const { id, into } = this, ids = this.#ids;
    this.#set([...this.entries, { ...one, chapter: into }]);
    if (!id) return;
    this.#keep(async () => { const { entryId } = await change<{ entryId: string }>(`lists/${id}/items`, { mediaId: one.work }); ids.set(one.id, entryId); });
    if (into) this.#arranged();
  }
  take(entry: string) {
    const { id } = this, ids = this.#ids;
    this.entries = this.entries.filter((one) => one.id !== entry);
    if (id) this.#keep(() => change(`lists/${id}/items`, { entryId: ids.get(entry) ?? entry }, 'DELETE'));
  }
  /** Where it stands among those it is with: the whole list, or its chapter. */
  among = (entry: Entry) => { const all = this.parts.find(({ entries }) => entries.some(({ id }) => id === entry.id))?.entries ?? []; return { at: all.findIndex(({ id }) => id === entry.id), of: all.length, first: all[0], all }; };
  move(entry: Entry, to: number) {
    const { at, all } = this.among(entry), other = all[Math.max(0, Math.min(all.length - 1, to))];
    if (!other || other.id === entry.id || at < 0) return;
    this.entries = moved(this.entries, this.entries.findIndex(({ id }) => id === entry.id), this.entries.findIndex(({ id }) => id === other.id));
    this.#arranged();
  }
  chapter(entry: Entry, chapter: string | undefined) { this.#set([...this.entries.filter(({ id }) => id !== entry.id), { ...entry, chapter }]); this.#arranged(); }

  /** The first one takes in what is there already. */
  addChapter(name: string) { const chapter = { id: crypto.randomUUID(), name }; const first = !this.chapters.length; this.chapters = [...this.chapters, chapter]; this.into = chapter.id; this.#set(first ? this.entries.map((one) => ({ ...one, chapter: chapter.id })) : this.entries); this.#arranged(); }
  nameChapter(id: string, name: string) { const called = name.trim(); if (!called || this.chapters.some((one) => one.id === id && one.name === called)) return; this.chapters = this.chapters.map((one) => (one.id === id ? { ...one, name: called } : one)); this.#arranged(); }
  moveChapter(id: string, by: number) { const at = this.chapters.findIndex((one) => one.id === id); this.chapters = moved(this.chapters, at, at + by); this.#set(this.entries); this.#arranged(); }
  /** Its titles stay in the list. */
  dropChapter(id: string) { this.chapters = this.chapters.filter((one) => one.id !== id); if (this.into === id) this.into = this.chapters.at(-1)?.id; this.#set(this.entries.map((one) => (one.chapter === id ? { ...one, chapter: undefined } : one))); this.#arranged(); }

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
      const { playlist, layout, chapters } = this, description = this.story.trim() || undefined, entries = this.entries;
      const { id } = await change<{ id: string }>('lists', { name, description, playlist, layout, mediaIds: entries.map(({ work }) => work) });
      if (chapters.length) {
        // The places it gave them come in the same order.
        const { titles } = await api<ListAnswer>(`lists/${id}/whole`, undefined, 'GET');
        await change(`lists/${id}/arrange`, { chapters, entries: titles.map((one, i) => ({ id: one.id, chapter: (entries[i]?.work === one.work ? entries[i] : entries.find(({ work }) => work === one.work))?.chapter })) });
      }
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
