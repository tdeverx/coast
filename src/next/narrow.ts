// How a page is sorted and what of it shows: the page says what there is to set, and the button beside the menu has it. No looks in here.
import type { IconName } from 'coastal';

/** `short`: how it reads among others, like "not seen". */
export type Choice<Value extends string = string> = { value: Value; label: string; short?: string };
export type Setting = {
  key: string; label: string; icon: IconName;
  value: string; choices: readonly Choice[]; set: (value: string) => void;
  /** What it is while nobody set anything. Without it the first. */
  plain?: string;
  /** Only in which order, so nothing is left out. */
  order?: boolean;
};
export type Narrow = { settings: Setting[]; /** All of them back at once. */ clear: () => void; /** Opens any one of what shows. */ any?: () => void };

export const chosen = ({ value, choices }: Setting) => choices.find((one) => one.value === value) ?? choices[0]!;
export const changed = (settings: readonly Setting[]) => settings.filter(({ value, choices, plain = choices[0]?.value }) => value !== plain);
/** What of it shows, in a few words. Empty for all of it. */
export const wordsOf = (settings: readonly Setting[]) => changed(settings).filter(({ order }) => !order).map((one) => { const { short, label } = chosen(one); return short ?? label.toLowerCase(); }).join(', ');

/** Movies, shows or both, for what holds the two. */
export type Of = '' | 'movie' | 'show';
export const kinds: Choice<Of>[] = [{ value: '', label: 'Everything' }, { value: 'movie', label: 'Movies' }, { value: 'show', label: 'Shows' }];
/** The same for a page that holds everything. */
export type Any = Of | 'album' | 'book' | 'comic' | 'game';
const shows = new Set(['show', 'season', 'episode', 'series']), movies = new Set(['movie', 'film']);
/** By what the server or a card calls it. */
export const isOf = (kind: string, of: string) => !of || (of === 'show' ? shows.has(kind) : of === 'movie' ? movies.has(kind) : of === kind);
