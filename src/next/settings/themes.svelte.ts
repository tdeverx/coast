import { scheme, type Slot, type Finish, type Theme } from 'coastal';
import { MediaQuery } from 'svelte/reactivity';
import { alike, kept, keptIn, named, presets, read, written, type Mode, type Named } from './themes';

/** Where the three materials are, for the themes to read and to set. */
export type Holds = { readonly theme: Theme; put: (theme: Theme) => void };

/** The themes there are, and which one is in use. Those that come with Coast never change: change something in one and it goes on as one of your own. */
export class Themes {
  /** Your own, the newest last. */
  own = $state.raw<Named[]>([]);
  #at = $state(presets[0]!.id);
  #many = 0;
  #mode = $state<Mode>('dark');
  constructor(private holds: Holds, kept: { at?: string; mode?: Mode; own?: Omit<Named, 'id'>[] } = {}, private keep: (kept: { at?: string; mode: Mode; own: Named[] }) => void = () => {}) {
    this.own = (kept.own ?? []).map((one) => ({ id: `own-${++this.#many}`, ...one }));
    this.#mode = kept.mode ?? 'dark';
    this.#at = [...this.own, ...presets].find(({ name }) => name === kept.at)?.id ?? presets[0]!.id;
  }
  readonly all = $derived([...presets, ...this.own]);
  get theme() { return this.holds.theme; }
  /** The one in use. The materials can be set elsewhere too, and then it may be none of them. */
  readonly now = $derived.by((): Named | undefined => { const it = this.all.find(({ id }) => id === this.#at); return it && alike(it.theme, this.theme) ? it : this.all.find(({ theme }) => alike(theme, this.theme)); });
  readonly mine = $derived(!!this.now && this.own.includes(this.now));

  /** Light, dark, or as the device is. */
  get mode() { return this.#mode; }
  set mode(to: Mode) { this.#mode = to; this.#keep(); }

  pick = ({ id, theme }: Named) => { this.#at = id; this.#put(theme); };
  #put(theme: Theme) { this.holds.put(theme); this.#keep(); }
  #keep() { this.keep({ at: this.all.find(({ id }) => id === this.#at)?.name, mode: this.#mode, own: this.own }); }
  /** One of the materials, changed. */
  set = (slot: Slot, change: Partial<Finish>) => {
    const theme = { ...this.theme, [slot]: { ...this.theme[slot], ...change } }, { now } = this;
    if (now && this.mine) this.own = this.own.map((one) => (one.id === now.id ? { ...one, theme } : one));
    else return this.#add(now ? `My ${now.name}` : 'My theme', theme);
    this.#at = now.id;
    this.#put(theme);
  };
  /** One more of your own, the same as the one in use, to go on from. */
  add = () => this.#add(this.now && !this.mine ? `My ${this.now.name}` : this.now?.name ?? 'My theme', this.theme);
  #add(called: string, theme: Theme) {
    const name = this.#free(called), one = { id: `own-${++this.#many}`, name, theme };
    this.own = [...this.own, one];
    this.pick(one);
  }
  /** The same name with a number, when there is one already. */
  #free(name: string) {
    const taken = new Set(this.all.map((one) => one.name)), bare = name.replace(/ \d+$/, '');
    if (!taken.has(name)) return name;
    for (let i = 2; ; i += 1) { const next = `${named(bare).slice(0, 20)} ${i}`; if (!taken.has(next)) return next; }
  }
  rename = (name: string) => { const { now } = this, next = named(name); if (now && this.mine && next) this.own = this.own.map((one) => (one.id === now.id ? { ...one, name: next } : one)); this.#keep(); };
  remove = (gone: Named) => { if (gone.id === this.now?.id) this.pick(presets[0]!); this.own = this.own.filter(({ id }) => id !== gone.id); this.#keep(); };
  /** What someone pasted. Says whether it was a theme. */
  paste = (line: string) => { const found = read(line); if (found) this.#add(found.name, found.theme); return !!found; };
  copy = (one: Named) => copied(written(one));
}

/** Puts it where paste finds it. Some places do not let a page do that by itself, and then the old way still may. */
async function copied(words: string) {
  try { await navigator.clipboard.writeText(words); return true; } catch { /* the old way */ }
  const hand = (event: ClipboardEvent) => { event.clipboardData?.setData('text/plain', words); event.preventDefault(); };
  document.addEventListener('copy', hand, { once: true });
  const did = document.execCommand('copy');
  document.removeEventListener('copy', hand);
  return did;
}

const day = new MediaQuery('(prefers-color-scheme: light)');
/** Makes the page as light or dark as the themes say. Before the first piece is drawn, and in an effect after that. */
export const follow = ({ mode }: Themes) => { scheme.now = mode === 'auto' ? (day.current ? 'light' : 'dark') : mode; };

const key = 'coast:theme';
/**
 * The themes of this device. What someone chose and what they made stay in the browser, as the progressive blur does, each as the line a theme is
 * sent to a friend with. So whatever is in there that is not a theme is nothing, and Coast starts as it comes.
 */
export function onDevice(): Themes {
  let words: string | null = null;
  try { words = localStorage.getItem(key); } catch { /* A browser that keeps nothing starts over each time. */ }
  const { at, mode, theme: was, own } = keptIn(words);
  let theme = $state.raw(was);
  return new Themes({ get theme() { return theme; }, put: (next) => { theme = next; } }, { at, mode, own }, (now) => {
    try { localStorage.setItem(key, kept({ ...now, theme })); } catch { /* It still counts until the page is left. */ }
  });
}
