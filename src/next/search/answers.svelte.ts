// What Coast's server finds for what was typed. What Coast knows itself comes right away. What is known outside is only asked for once someone gets that far, one medium at a time, so a slow service holds up nothing else.
import { api } from '#lib/ui/client.js';
import type { SearchAnswer, SearchPerson } from '#lib/search-answer.js';
import type { SearchSurface } from '#lib/search-selection.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import { typed } from '../typed';
import { castOf, titleOf, type Title } from './found';

/** by hand: long enough to have stopped typing, before anyone outside is asked */
const REST = 350;
const wait = (ms: number, signal: AbortSignal) => new Promise<void>((done, stop) => { const timer = setTimeout(done, ms); signal.addEventListener('abort', () => { clearTimeout(timer); stop(signal.reason); }, { once: true }); });
const workOf = (item: ShelfItem) => ('workId' in item && item.workId) || item.id;
const titlesOf = ({ items, yours }: SearchAnswer) => items.map((item) => titleOf(item, yours.includes(workOf(item))));
/** What is known outside of one medium: how far it was asked for, and whether it goes on. */
type Beyond = { titles: Title[]; people?: SearchPerson[]; page: number; more: boolean; busy: boolean };

export class Answers {
  #known = $state.raw<{ text: string; titles: Title[]; people?: SearchPerson[] }>();
  /** In the order they came in, so what comes next stands under what is there. */
  #beyond = $state.raw<{ of: SearchSurface; found: Beyond }[]>([]);
  /** What Coast knows is on its way. */
  busy = $state(false);
  /** The search itself did not answer, and how often that was tried again. */
  failed = $state(false);
  tries = $state(0);
  #text = '';
  #typed = 0;
  #going?: AbortController;
  /** `mediums`: the ones there are for whoever looks. `keep` makes a change, and whoever shows it keeps the keys on what they were on. */
  constructor(readonly mediums: () => SearchSurface[], readonly keep: (change: () => void) => void) {}

  #of = (medium: SearchSurface) => this.#beyond.find(({ of }) => of === medium)?.found;
  /** They are the answer to this, and not to what was typed before. */
  fits = (text: string) => this.#known?.text === text.slice(0, 200);
  readonly cast = $derived(castOf(this.#known?.text ?? '', [...(this.#known?.people ?? []), ...(this.#of('watch')?.people ?? [])]));
  /** Theirs, and what is in the library. */
  readonly here = $derived.by(() => { const all = new Map([...(this.#known?.titles ?? []), ...this.#beyond.flatMap(({ found }) => found.titles)].filter(({ here, mine }) => here || mine).map((title) => [title.id, title])); return [...all.values()]; });
  /** What is neither, by medium, once all of its first page is in. What Coast knows of it counts too, also when the service is away. */
  readonly away = $derived(this.#beyond.filter(({ found }) => found.page).map(({ of, found }) => ({ of, titles: [...new Map([...found.titles, ...(this.#known?.titles ?? []).filter(({ medium }) => medium === of)].filter(({ here, mine }) => !here && !mine).map((title) => [title.id, title])).values()] })));
  /** Everything of a first page is in, of one medium or of all. */
  settled = (medium?: SearchSurface) => !this.busy && (medium ? [medium] : this.mediums()).every((one) => !!this.#of(one)?.page);
  /** There is another page of it. */
  goesOn = (medium: SearchSurface) => !!this.#of(medium)?.more;

  /** Something else was typed. An answer to what was typed before is let go. */
  find(text: string, again = false) {
    if (text && !again && this.#going && !this.#going.signal.aborted && this.#text === text) return;
    this.stop(); this.#text = text; this.#typed = Date.now(); this.#beyond = [];
    if (!again) this.failed = false;
    this.busy = !!text;
    if (!text) return;
    const going = this.#going = new AbortController(), { signal } = going;
    void (async () => {
      await wait(again ? 0 : typed, signal);
      const answer = await this.#ask({ scope: 'library' }, signal);
      signal.throwIfAborted();
      this.keep(() => { this.#known = { text, titles: titlesOf(answer), people: answer.people }; this.busy = this.failed = false; this.tries = 0; });
    })().catch(() => { if (!signal.aborted) { this.failed = true; this.busy = false; } });
  }
  again = () => { this.tries++; this.find(this.#text, true); };
  stop = () => { this.#going?.abort(); this.#going = undefined; };
  /** The end of what is there comes near: what is known outside is asked for, and of one medium also what comes after that. */
  further = (medium?: SearchSurface) => {
    if (!this.#text || this.busy || this.failed || !this.#going) return;
    for (const one of medium ? [medium] : this.mediums()) { const had = this.#of(one); if (!had || medium && had.more && !had.busy) void this.#look(one, (had?.page ?? 0) + 1, this.#going.signal); }
  };
  #set = (of: SearchSurface, found: Beyond, last = false) => { const others = this.#beyond.filter((one) => one.of !== of); this.#beyond = last ? [...others, { of, found }] : this.#beyond.some((one) => one.of === of) ? this.#beyond.map((one) => (one.of === of ? { of, found } : one)) : [...others, { of, found }]; };
  async #look(of: SearchSurface, page: number, signal: AbortSignal) {
    const had = this.#of(of) ?? { titles: [], people: [], page: 0, more: false };
    this.#set(of, { ...had, busy: true });
    let found: Beyond = { ...had, page, more: false, busy: false };
    try {
      await wait(Math.max(0, this.#typed + REST - Date.now()), signal);
      const answer = await this.#ask({ scope: 'all', surface: of, page: `${page}` }, signal);
      found = { ...found, titles: [...had.titles, ...titlesOf(answer)], people: [...(had.people ?? []), ...(answer.people ?? [])], more: answer.more };
    } catch { /* There is still what Coast knows, and the way to go on looking there. */ }
    if (!signal.aborted) this.keep(() => this.#set(of, found, page === 1));
  }
  #ask = (what: Record<string, string>, signal: AbortSignal) => api<SearchAnswer>(`search?${new URLSearchParams({ q: this.#text, ...what })}`, undefined, 'GET', { signal });
}
