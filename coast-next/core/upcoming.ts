// What is upcoming, as what the one page of rows is handed, in each take on it. What is on is made up around today, see `data.ts`. No looks in here.
import { wayBack } from '../../src/next/way-back';
import * as pool from '../row-styles/pool';
import { mine } from '../card/yours.svelte';
import { heroOf, type Title } from '../search/brain/library';
import type { Core } from './core.svelte';
import { channels, clock, DAY_LONG, guideArt, say, titleOf, today, type Out } from './data';
import { eventsOf } from './events';
import { isHere } from './here';
import { networks } from './houses';
import type { Plays } from './plays.svelte';
import type { Card, Channel, Spec } from './rows';
import type { Sheet } from './sheet';

type On = Out & { minutes: number; name: string };
const HOUR = 60, HALF = 30;
/** by hand: what is on before five in the morning still belongs to the evening before */
const NIGHT = 5 * HOUR;
/** Only those with a page of their own, as every name leads there. */
const lines = networks.flatMap(({ name }) => channels.find((one) => one.name === name) ?? []).map(({ name, all }) => ({ name, all: all.map((one): On => ({ ...one, name })) }));
/** What is on or still to come, up to the end of that evening. */
const from = (all: On[], start: number, end: number) => all.filter(({ at, minutes }) => at + minutes > start && at < end);
const endOf = (now: number) => (now < NIGHT ? NIGHT : DAY_LONG + NIGHT);
const large = (title: Title) => ({ ...title, large: guideArt(title) });
const lower = (text: string) => text[0]!.toLowerCase() + text.slice(1);
const left = ({ at, minutes }: On, now: number) => at + minutes - now;
/** The ones with the most to show first: a name as a picture, a story. */
const worth = ({ title }: On) => Number(!!title.logo) * 2 + Number(!!title.story) + Number(!!title.large);
const best = (all: On[]) => all.toSorted((one, other) => worth(other) - worth(one));
const once = (all: On[]) => all.filter(({ title }, i) => all.findIndex((one) => one.title.id === title.id) === i);
const cardOf = (one: On, line: string): Card => ({ title: large(one.title), line });
const nowOn = (now: number) => lines.flatMap(({ all }) => from(all, now, now + 1));

/** What it says beside its buttons: where it is on, and when. */
const noteOf = (one: On, now: number) => (one.at <= now ? `On ${one.name} now, ${pool.long(left(one, now))} left` : one.line === 'Season premiere' ? `Season premiere, ${clock(one.at)} on ${one.name}` : `${clock(one.at)} on ${one.name}`);
const top = (all: On[], now: number) => all.map((one) => heroOf(large(one.title), { note: noteOf(one, now) }));
/** One that is on, what starts tonight, and the next two. */
const tonight = (now: number) => {
  const on = best(nowOn(now)), next = best(lines.flatMap(({ all }) => from(all, now, endOf(now)).filter(({ at }) => at > now && at < now + 3 * HOUR))), first = next.filter(({ line }) => line === 'Season premiere');
  return once([...on.slice(0, 1), ...first.slice(0, 1), ...next]).slice(0, 4);
};

const row = (key: string, name: string, cards: Card[], more: Partial<Spec> = {}): Spec => ({ key, name, as: 'cards', aired: true, cards, ...more });
/** What comes out is on no channel. It has its own row, with the art of what it belongs to. */
const out = (): Spec => row('out', 'Out today', eventsOf(3).filter(({ id }) => !id.endsWith('party')).map((one): Card => { const day = Math.floor(one.at / DAY_LONG), line = `${one.line}${day ? `, ${day === 1 ? 'tomorrow' : say(today + day, { weekday: 'long' })}` : ''}`; return one.work ? { work: { ...one.work, wide: one.art, line } } : { title: { ...large(titleOf(one.title!)!) }, line }; }), { name: 'Coming out' });
const parties: Spec = { key: 'parties', name: 'planned', as: 'approved', row: { of: 'tickets', look: 'planned', on: 'upcoming' } };
/** The best of an evening, with each hour large before what begins in it. */
function byHour(key: string, name: string, start: number, end: number, each = 3): Spec {
  const all = lines.flatMap(({ all }) => all.filter(({ at }) => at > start && at < end)), hours = [...new Set(all.map(({ at }) => Math.floor(at / HOUR)))].sort((one, other) => one - other), had = new Set<string>();
  return row(key, name, hours.flatMap((hour) => {
    const some = best(once(all.filter(({ at, title }) => Math.floor(at / HOUR) === hour && !had.has(title.id)))).slice(0, each).sort((one, other) => one.at - other.at);
    for (const { title } of some) had.add(title.id);
    return some.map((one, i): Card => ({ ...cardOf(one, `${clock(one.at)}, ${one.name}`), ...(!i && { place: clock(hour * HOUR).slice(0, 2), when: 'From' }) }));
  }));
}
const dayName = (on: number) => (on === 1 ? 'Tomorrow' : say(today + on, { weekday: 'long' }));
const evenings = (many: number) => Array.from({ length: many }, (_, i) => byHour(`day ${i + 1}`, dayName(i + 1), (i + 1) * DAY_LONG + 19 * HOUR - 1, (i + 1) * DAY_LONG + 24 * HOUR, 2));
/** A name that leads to its page, cut out of something it shows. */
const named = (name: string, all: On[]): Partial<Spec> => ({ to: { page: 'studio', about: name }, art: guideArt(all[1]?.title ?? all[0]!.title) });

/** Everything at once: each line begins at the same minute. */
function guide(key: string, name: string, start: number, end: number, core: Core, now?: number): Spec {
  const cut = ({ at, minutes }: { at: number; minutes: number }) => { const begins = Math.max(at, start), ends = Math.min(at + minutes, end); return { at: begins, minutes: ends - begins }; };
  const all = lines.map(({ name, all }): Channel => { const on = from(all, start, end); return { name, art: named(name, on).art, href: `#studio-${encodeURIComponent(name)}`, all: on.map((one) => ({ id: one.id, name: one.title.name, line: `${clock(one.at)}, ${lower(one.line)}`, art: guideArt(one.title), ...cut(one) })) }; });
  return { key, name, as: 'guide', guide: { channels: all, start, now }, onpick: (id) => core.open(id.slice(id.lastIndexOf(' ') + 1)) };
}

/** Which minutes the bar goes along: this evening, or the hours round now. */
const span = (now: number) => { const start = now >= 18 * HOUR ? 18 * HOUR : Math.max(0, Math.floor(now / HOUR) * HOUR - HOUR); return { start, length: 8 * HOUR }; };
const momentOf = ({ now, look }: Core) => (look === undefined ? now : span(now).start + look);
/** The media bar, along the evening. */
export function evening(core: Core) {
  const { now } = core, { start, length } = span(now), look = core.look, at = now - start;
  const go = (to?: number) => { if (to === undefined) return; const on = Math.max(0, Math.min(length - HALF, Math.round(to / HALF) * HALF)); core.look = Math.abs(on - at) < HALF / 2 ? undefined : on; };
  const turn = (by: number) => () => go((Math.floor((look ?? at) / HALF) + by) * HALF);
  return {
    onseek: go, onlook: go, onback: turn(-1), onskip: turn(1), pages: [wayBack(look !== undefined, () => { core.look = undefined; })], play: undefined,
    playing: { kind: 'page' as const, one: 'half hour', id: 'evening', title: 'Tonight', at, length, look, step: HALF, chapters: Array.from({ length: length / HOUR }, (_, i) => ({ at: i * HOUR, title: clock(start + i * HOUR) })),
      what: (to: number) => { const minute = start + to, rest = Math.round((minute - now) / HALF) * HALF, one = best(nowOn(minute))[0]; return { id: `at ${Math.floor(minute / HALF)}`, name: one?.title.name ?? 'Nothing on', line: one?.name, art: one && guideArt(one.title), at: clock(Math.round(minute)), rest: rest > 0 ? `in ${pool.long(rest)}` : rest < 0 ? 'Earlier' : 'Now' }; } },
  };
}

export function upcoming(take: string | undefined, core: Core, plays: Plays): Sheet | undefined {
  const { now } = core, end = endOf(now), on = nowOn(now), start = Math.max(0, Math.floor((now - HALF / 3) / HALF) * HALF);
  const acts: Sheet['acts'] = (id) => {
    const title = titleOf(id)!, about = { icon: 'info' as const, label: 'Learn more', onclick: () => core.open(id) }, saved = !!mine.of(id).saved;
    const keep = { icon: 'bookmark' as const, label: saved ? 'Kept for later' : 'Keep for later', onclick: () => mine.set(id, { saved: !saved }) };
    return isHere('screen', id) ? { main: [{ icon: 'play', label: 'Play', onclick: () => plays.watch(title) }], more: [keep, about] } : { main: [about], more: [keep] };
  };
  if (take === '1') return { top: top(tonight(now), now), acts, rows: [guide('guide', now < NIGHT ? 'Tonight' : 'Today', start, end, core, now), out(), parties, ...evenings(3)] };
  if (take === '2') return { top: top(tonight(now), now), acts, rows: [
    row('now', 'On now', best(on).slice(1).map((one) => cardOf(one, `${one.name}, ${pool.long(left(one, now))} left`))), byHour('later', 'Later today', now, end),
    out(), parties, ...evenings(1),
    ...lines.map(({ name, all }) => { const theirs = from(all, now, end).slice(0, 10); return row(name, name, theirs.map((one) => cardOf(one, one.at <= now ? `On now, ${pool.long(left(one, now))} left` : `${clock(one.at)}, ${lower(one.line)}`)), named(name, theirs)); }),
    ...evenings(5).slice(1),
  ] };
  if (take === '3') {
    const at = momentOf(core), live = best(nowOn(at)), next = lines.flatMap(({ all }) => all.find((one) => one.at > at) ?? []).sort((one, other) => one.at - other.at), said = at === now ? 'On now' : `On at ${clock(at)}`;
    return { top: live.slice(0, 1).map((one) => heroOf(large(one.title), { note: at === now ? noteOf(one, now) : one.at === at ? `Begins at ${clock(at)} on ${one.name}` : `On ${one.name} since ${clock(one.at)}` })), acts, rows: [
      row('at', said, live.slice(1).map((one) => cardOf(one, `${one.name}, until ${clock(one.at + one.minutes)}`))), row('after', 'After that', next.map((one) => cardOf(one, `${clock(one.at)}, ${one.name}`))),
      out(), parties, ...evenings(3),
    ] };
  }
  if (take === '4') return { top: top(tonight(now), now), acts, rows: [
    ...lines.map(({ name, all }): Spec => { const theirs = from(all, now, end); return { key: name, name, as: 'slices', ...named(name, theirs), onpick: (id) => core.open(id.slice(id.lastIndexOf(' ') + 1)), slices: theirs.map((one) => ({ id: one.id, name: one.title.name, line: `${clock(one.at)}, ${lower(one.line)}`, short: clock(one.at), art: guideArt(one.title), seen: false, left: one.at <= now ? left(one, now) : undefined, sealed: false })) }; }),
    out(), parties, ...evenings(3),
  ] };
}
