import { scheme, theme } from 'coastal';
import { MediaQuery } from 'svelte/reactivity';
import { keptIn, presets, type Kept, type Mode, type Named } from './themes';

const day = new MediaQuery('(prefers-color-scheme: light)');

/** Which of the two themes is in use, and whether it is light or dark. */
export class Themes {
  /** The ones there are. Only a page to try things on puts others here. */
  all = $state.raw<readonly Named[]>(presets);
  #kept = $state.raw<Kept>(keptIn(null));
  constructor(kept?: Kept, private keep: (kept: Kept) => void = () => {}) { if (kept) this.#kept = kept; }
  readonly now: Named = $derived(this.all.find(({ id }) => id === this.#kept.id)!);
  /** Each as it is on the page now, to pick from. */
  readonly shown = $derived(this.all.map((one) => ({ id: one.id, name: one.name, theme: one[scheme.now] })));
  pick = ({ id }: Pick<Named, 'id'>) => this.#set({ id });
  /** Light, dark, or as the device is. */
  get mode() { return this.#kept.mode; }
  set mode(mode: Mode) { this.#set({ mode }); }
  #set(change: Partial<Kept>) { this.#kept = { ...this.#kept, ...change }; this.keep(this.#kept); }
}

/** Makes the page what the themes say, now and with every change. While a component is put together, so no piece is glass or dark for a moment that someone made plain or light. */
export function wearThemes(themes: Themes) {
  const lit = () => { scheme.now = themes.mode === 'auto' ? (day.current ? 'light' : 'dark') : themes.mode; }, made = () => { Object.assign(theme, themes.now[scheme.now]); };
  lit(); made();
  $effect(lit);
  // Also when a film makes the page dark for as long as it has the screen.
  $effect(made);
  return themes;
}

const key = 'coast:look', before = 'coast:theme';
/** The themes of this device: what someone chose stays in the browser, as the progressive blur does. What it kept while there were more themes stays where it was. */
export function onDevice(): Themes {
  const has = (key: string) => { try { return localStorage.getItem(key); } catch { return null; /* A browser that keeps nothing starts over each time. */ } };
  return new Themes(keptIn(has(key), has(before)), (now) => { try { localStorage.setItem(key, JSON.stringify(now)); } catch { /* It still counts until the page is left. */ } });
}
