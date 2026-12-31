// The history of one title, read a page at a time, and taking entries out of it, one or several at once.
import { api, ApiError, changeMany, message } from '#lib/ui/client.js';
import { createResource, uniqueItems } from '#lib/ui/resource.svelte.js';
import type { Made } from '../badges';
import { grouped, listened, opened, pastKind, played, removalsOf, removedSays, screened, type Listened, type Opened, type Past, type PastPage, type Played, type Removed, type Screened } from './words';

type Known = { all: Past[]; at: number; pages: number };

export class History {
  #read = createResource<Known>({ all: [], at: 0, pages: 1 });
  /** When the server read what someone is looking at. It refuses to take out what it does not know from then. */
  #before = '';
  /** Something was taken out, so the pages no longer start where they did. */
  #moved = false;
  /** Taking some out right now. */
  busy = $state(false);
  /** Why that did not work. */
  refused = $state('');
  readonly kind;
  readonly target;

  /** `round` is the playthrough of a game, whose sessions these are. Without one there are none. */
  constructor(id: string, private made: Made, round: string | undefined, private said: (text: string) => void) {
    this.kind = pastKind(made);
    this.target = this.kind === 'game' ? round : this.kind && id;
  }
  get all() { return this.#read.data.all; }
  get more() { return this.#read.data.at < this.#read.data.pages; }
  get reading() { return this.#read.busy; }
  get failed() { return this.#read.error; }
  get ready() { return this.#read.ready; }

  async #page(at: number, signal: AbortSignal): Promise<PastPage> {
    const { target, kind } = this, ask = <T>(path: string) => api<T>(path, undefined, 'GET', { signal });
    if (kind === 'music') return listened(await ask<Listened>(`music/${target}/history?page=${at}`));
    if (kind === 'reading') return opened(await ask<Opened>(`reading/${target}/history?page=${at}`));
    if (kind === 'game') return played(await ask<Played>(`game-playthroughs/${target}?page=${at}`));
    if (at > 1) return screened(await ask<Screened>(`media/${target}/activity?page=${at}`), grouped(this.made));
    // The first page comes with when it was read.
    const { data } = await ask<{ data: { activity: Screened; historySnapshot: string } }>(`media/details?${new URLSearchParams({ href: `/media/${target}/history` })}`);
    this.#before = data.historySnapshot;
    return screened(data.activity, grouped(this.made));
  }
  /** All pages up to this one. Only the last is asked for, unless they moved. */
  #to = (last: number) => this.#read.load(async (signal) => {
    const from = this.#moved ? 0 : this.#read.data.at;
    let known: Known = from ? this.#read.data : { all: [], at: 0, pages: 1 };
    for (let at = from + 1; at <= last && (at === 1 || at <= known.pages); at += 1) {
      const { items, pages } = await this.#page(at, signal);
      known = { all: uniqueItems([...known.all, ...items], ({ id }) => id), at, pages };
    }
    this.#moved = false;
    return known;
  });
  next = async () => {
    if (!this.kind || !this.target || this.reading || this.busy) return;
    await this.#to(this.#read.data.at + 1);
  };
  /** All of it, also what is further back, for whoever wants everything gone. Says whether it is all there. */
  whole = async () => {
    if (!this.kind || !this.target || this.reading || this.busy) return false;
    if (this.more) await this.#to(this.#read.data.pages);
    return !this.more && !this.failed;
  };
  /** Takes them out. What is left is read again, as the server has it then. */
  remove = async (entries: readonly Past[]) => {
    const { kind, target } = this;
    if (this.busy || !kind || !target || !entries.length) return;
    this.busy = true; this.refused = '';
    const gone = new Set<string>();
    let queued = 0;
    /** What is gone is gone, also when the next one was refused. */
    const tell = () => {
      if (!gone.size) return;
      const { all, at, pages } = this.#read.data;
      this.#read.replace({ all: all.filter(({ id }) => !gone.has(id)), at, pages });
      this.#moved = true;
      this.said(removedSays(kind, { removed: gone.size, queued }));
    };
    try {
      const ids = entries.map(({ id }) => id), steps = removalsOf(kind, target, ids, this.#before);
      const done = await changeMany<Removed>(steps, undefined, 'DELETE', { onApplied: (at) => { for (const id of steps.length === 1 ? ids : [ids[at]!]) gone.add(id); } });
      queued = done.reduce((all, one) => all + (one.queued ?? 0), 0);
      tell();
      void this.#to(this.#read.data.at);
    } catch (cause) {
      tell();
      this.refused = message(cause);
      // It changed meanwhile, so show it as it is now.
      if (gone.size || (cause instanceof ApiError && cause.status === 409)) { this.#moved = true; void this.#to(this.#read.data.at); }
    } finally { this.busy = false; }
  };
  stop = () => this.#read.dispose();
}
