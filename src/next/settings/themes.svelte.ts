import { blurs, device, doing, scheme, theme, type Does, type Theme } from 'coastal';
import { MediaQuery } from 'svelte/reactivity';
import { keptIn, presets, unblurred, type Blur, type Kept, type Mode, type Named } from './themes';

const day = new MediaQuery('(prefers-color-scheme: light)'), handheld = new MediaQuery('pointer: coarse');

/** Which of the two themes is in use, and whether it is light or dark. */
export class Themes {
  /** The ones there are. Only a page to try things on puts others here. */
  all = $state.raw<readonly Named[]>(presets);
  #kept = $state.raw<Kept>(keptIn(null));
  constructor(kept?: Kept, private keep: (kept: Kept) => void = () => {}) { if (kept) this.#kept = kept; }
  readonly now: Named = $derived(this.all.find(({ id }) => id === this.#kept.id)!);
  /** What a theme is made of on the page now, with what someone turned on or off in it. */
  worn = (one: Named): Theme => ({ ...one[scheme.now], does: { ...one[scheme.now].does, ...this.#kept.does?.[one.id] } });
  /** What the one in use does. */
  readonly does: Required<Does> = $derived(doing(this.now.dark.primary, this.worn(this.now)));
  /** Turns one of those on or off in the theme in use. Back to how the theme comes, nothing is kept. */
  turn = (what: keyof Does, on: boolean) => {
    const { id } = this.now, { [what]: _, ...rest } = this.#kept.does?.[id] ?? {}, own = doing(this.now.dark.primary, this.now.dark)[what] === on ? rest : { ...rest, [what]: on };
    this.#set({ does: { ...this.#kept.does, [id]: own } });
  };
  /** How much of the progressive blur the one in use has. As the theme comes, nothing is kept. */
  get blur() { return this.#kept.blur?.[this.now.id] ?? unblurred; }
  set blur(to: Blur) { const { id } = this.now, { [id]: _, ...rest } = this.#kept.blur ?? {}; this.#set({ blur: to === unblurred ? rest : { ...rest, [id]: to } }); }
  /** Each as it is on the page now, to pick from. */
  readonly shown = $derived(this.all.map((one) => ({ id: one.id, name: one.name, theme: this.worn(one) })));
  pick = ({ id }: Pick<Named, 'id'>) => this.#set({ id });
  /** Light, dark, or as the device is. */
  get mode() { return this.#kept.mode; }
  set mode(mode: Mode) { this.#set({ mode }); }
  #set(change: Partial<Kept>) { this.#kept = { ...this.#kept, ...change }; this.keep(this.#kept); }
}

/** Makes the page what the themes say, now and with every change. While a component is put together, so no piece is glass or dark for a moment that someone made plain or light. */
export function wearThemes(themes: Themes) {
  const lit = () => { scheme.now = themes.mode === 'auto' ? (day.current ? 'light' : 'dark') : themes.mode; }, made = () => { Object.assign(theme, themes.worn(themes.now)); };
  // It reaches every blur in the kit. On Automatic a device held in the hand fades what scrolls away and keeps every blur that stands, and so does one that struggles.
  const soft = () => {
    const { blur } = themes;
    blurs.none = blur === 'none';
    blurs.progressive = blur !== 'off';
    blurs.away = blur === 'on' || (blur !== 'off' && !handheld.current && !device.struggles);
  };
  lit(); made(); soft();
  $effect(lit);
  // Also when a film makes the page dark for as long as it has the screen.
  $effect(made);
  $effect(soft);
  return themes;
}

const key = 'coast:look', before = 'coast:theme';
/** The themes of this device: what someone chose stays in the browser. What it kept while there were more themes stays where it was. */
export function onDevice(): Themes {
  const has = (key: string) => { try { return localStorage.getItem(key); } catch { return null; /* A browser that keeps nothing starts over each time. */ } };
  return new Themes(keptIn(has(key), has(before)), (now) => { try { localStorage.setItem(key, JSON.stringify(now)); } catch { /* It still counts until the page is left. */ } });
}
