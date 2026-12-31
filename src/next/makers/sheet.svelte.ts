// What the pages of a network, a studio and of someone have: what they made stands behind their name, and plays from the top. No looks in here.
import { untrack } from 'svelte';
import { personKey } from '#lib/social/taste-people.js';
import type { PersonDetails } from '#lib/media/details.js';
import type { MakerAnswer, MakerKind } from '#lib/media/makers.js';
import type { TonightAnswer } from '#lib/recommendations/your-rows.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import type { MediaView } from '#lib/ui/types.js';
import { minuteOf } from '../for-you/cards';
import { pagesOf } from '../library/pages.svelte';
import { spanOf } from '../page/facts';
import { playOf } from '../page/features.svelte';
import type { Fill, Hands, Spec } from '../page/sheet';
import { under } from '../page/under';
import { picturesOf } from '../pictures';
import { nameOf, shownOf } from '../titles';
import { many } from '../when';
import { Asked } from './asked.svelte';
import { creditsOf, daysOf, decadeOf, factsOf, inOf, linksOf, livesOf, ofYear, roleOf, said, week } from './makers';

const whole = (item: ShelfItem): item is MediaView => !('href' in item);
/** The first of these that is there and nobody here has seen, else the first that is there. */
export function next(items: ShelfItem[], { can }: Hands) {
  const here = items.filter(whole).filter(({ available }) => available), one = here.find(({ watched }) => !watched) ?? here[0];
  return one && playOf(one, can.play, `Play ${nameOf(one)}`);
}
/** Covers behind a name, each once. */
export const walled = (arts: string[]) => (arts.length ? [...new Set(arts)] : undefined);

/** A network or a studio: this week, the newest, the best and every decade. */
export const maker = (kind: MakerKind, name: string): Fill => (hands) => {
  const network = kind === 'networks', asked = new Asked<MakerAnswer>(`makers/${kind}?${new URLSearchParams({ name })}`), airing = network ? new Asked<TonightAnswer>(`makers/networks/airing?${new URLSearchParams({ name, ...week() })}`) : undefined;
  $effect(() => { untrack(() => { void asked.load(); void airing?.load(); }); return () => { asked.stop(); airing?.stop(); }; });
  /** A network counts as whoever made it, so taste has one word for both. */
  const what = { trait: `studio:${name.toLowerCase()}` as const, name };
  const it = $derived(asked.answer), on = $derived(airing?.answer?.airing ?? []), days = $derived(daysOf(on)), all = $derived(days.flatMap((one) => one.all));
  const now = $derived.by(() => { const today = minuteOf(new Date()), first = days.find(({ name }) => name === 'Today'); return first?.all.find(({ at, minutes }) => at <= today && at + minutes > today); });
  const main = $derived(it && next([...it.newest, ...it.best, ...it.decades.flatMap(({ items }) => items)], hands));
  const rows = $derived.by((): Spec[] => (!it ? [] : [
    { key: 'week', name: 'This week', as: 'guide', days, start: Math.floor(Math.min(...all.map(({ at }) => at)) / 30) * 30, on: new Map(on.map(({ item }) => [item.id, item])) },
    { key: 'newest', name: 'Newest', as: 'cards', large: true, cards: it.newest.map((one) => ({ title: shownOf(one) })) },
    { key: 'best', name: `Best of ${name}`, as: 'cards', still: true, cards: it.best.map((one, i) => ({ title: shownOf(one), place: i + 1 })) },
    { key: 'years', name: 'Through the years', as: 'cards', caption: true, cards: it.decades.flatMap(({ from, items }) => items.map((one, i) => ({ title: ofYear(one), ...(!i && { place: said(from) }) }))) },
    { key: 'about', as: 'about', id: name, story: it.story, about: what, details: [
      ...(it.total ? [{ label: network ? 'Shows' : 'Movies', value: it.total.toLocaleString() }] : []), ...(it.from ? [{ label: 'From', value: it.from }] : []), ...(it.here ? [{ label: 'In your library', value: many(it.here, network ? 'show' : 'movie') }] : []),
      ...spanOf([...it.newest, ...it.decades.flatMap(({ items }) => items)].map(({ year }) => year)),
    ] },
    under(hands, network ? 'show' : 'movie'),
  ]));
  return {
    name, get waits() { return it ? undefined : { stage: asked.stage === 'ready' ? 'loading' as const : asked.stage, what: network ? 'network' : 'studio', again: () => void asked.load() }; },
    get top() {
      return it && [{ id: `${kind} ${name}`, name, logo: it.logo, wall: walled(it.wall.flatMap((cover) => picturesOf(cover, false).slice(0, 1))), facts: [network ? 'Network' : 'Studio', it.from, it.total && `${it.total} ${network ? 'shows' : 'movies'}`].filter((fact): fact is string => !!fact), story: it.story, note: now ? `Now on: ${now.name}` : it.here ? `${it.here} in your library` : undefined }];
    },
    acts: () => ({ main: main && [main], person: it && what, links: it?.links }), get rows() { return rows; },
  };
};

/** Someone who is in what you watch, or made it: what they are known for, and everything else by when it was. */
export const person = (id: number): Fill => (hands) => {
  const asked = new Asked<Omit<PersonDetails, 'credits'>>(`people/${id}`);
  $effect(() => { untrack(() => void asked.load()); return asked.stop; });
  // How many of them can be played stands at the top, and the first of those plays from there.
  const here = $derived.by(() => { const { revision } = hands; return untrack(() => pagesOf(creditsOf(id, 'here'), revision)); });
  $effect(() => { const mine = here; if (!untrack(() => mine.known)) void mine.first(); return mine.stop; });
  /** What they are known for, once its row has it: that is what stands behind their name. */
  let best = $state.raw<ShelfItem[]>([]);
  const one = $derived(asked.answer), main = $derived(next(here.items, hands)), decade = (item: ShelfItem) => { const at = decadeOf(item); return at ? said(at) : undefined; };
  const known = creditsOf(id, 'known'), acted = creditsOf(id, 'played'), made = creditsOf(id, 'made');
  const what = $derived(one && id > 0 ? { trait: personKey(id), name: one.name } : undefined);
  const rows = $derived.by((): Spec[] => (!one ? [] : [
    { key: 'known', as: 'list', list: known, shown: roleOf, waits: true, onfilled: (items) => { if (!best.length) best = items; } },
    { key: 'played', as: 'list', list: acted, shown: inOf, mark: decade },
    { key: 'made', as: 'list', list: made, shown: inOf },
    { key: 'about', as: 'about', id: String(id), story: one.biography || undefined, about: what, details: [...livesOf(one), ...(here.known && here.total ? [{ label: 'In your library', value: many(here.total, 'title') }] : [])] },
    under(hands, 'movie'),
  ]));
  return {
    get name() { return one?.name; }, get person() { return one?.name; },
    get waits() { return one ? undefined : { stage: asked.stage === 'ready' ? 'loading' as const : asked.stage, what: 'person', again: () => void asked.load() }; },
    get top() { return one && [{ id: String(one.id), name: one.name, face: { name: one.name, art: one.portrait }, wall: walled(best.flatMap((item) => picturesOf(item, false).slice(0, 1))), facts: factsOf(one), story: one.biography || undefined, note: here.known && here.total ? `${here.total} in your library` : undefined }]; },
    acts: () => ({ main: main && [main], person: what, links: one && hands.can.all ? linksOf(one) : undefined }), get rows() { return rows; },
  };
};
