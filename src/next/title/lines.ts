// What the bar at the foot goes along on the page of a movie, a show or a collection. Nothing is asked from here, and nothing is a look.
import { clock, toGo } from 'coastal';
import type { MediaView } from '#lib/ui/types.js';
import type { Along } from '../foot.svelte';
import type { Facts } from '../card/badges';
import { cardOf, picturesOf } from '../pictures';
import { factsOf, nameOf } from '../titles';
import { wayBack } from '../way-back';
import { placeAt, sceneAt, type Scene } from './scenes';
import { episodeAt, partsOf, type One } from './seasons';

/** What it does for all three. */
type Does = { id: string; name: string; /** Left out when someone may not. */ onplay?: () => void };
const plays = ({ onplay }: Does, label: string) => ({ onplay: () => onplay?.(), play: onplay && label });

/** A movie someone is in the middle of: lit up to where they stopped. Along it is every scene, and those still ahead keep to themselves. */
export function movieLine(of: Does & { scenes: Scene[]; /** Where someone stopped, in seconds. */ here: number; length: number; /** Where they look now. Nothing while that is where they stopped. */ look?: number; onlook: (to?: number) => void }): Along {
  const { id, name, scenes, here, length, look, onlook } = of, own = sceneAt(scenes, here), which = look === undefined ? own : sceneAt(scenes, look);
  /** by hand: nearer than this on the line is the place itself */
  const near = length / 200, go = (to: number) => onlook(Math.abs(to - here) < near ? undefined : Math.round(to));
  const turn = (by: number) => { const to = scenes[which + by]; return to && (() => onlook(which + by === own ? undefined : Math.ceil(to.at))); };
  return {
    ...plays(of, 'Resume'), holds: (to) => to === id, onlook: (to) => { if (to !== undefined) go(to); }, onseek: go, onback: turn(-1), onskip: turn(1), pages: [wayBack(look !== undefined, () => onlook(undefined))],
    playing: { kind: 'page', one: 'scene', id, title: name, at: here, length, look, chapters: scenes.map(({ at }, i) => ({ at, title: `Scene ${i + 1}` })), step: 60, what: (to) => placeAt(name, scenes, to, here, length) },
  };
}
/** All of a show: every episode of every season on one line, lit up to where someone is. */
export function showLine(of: Does & { /** Those that count, in order. */ all: One[]; /** How far someone is, in episodes. */ at: number; /** Which one is in view. Nothing while that is where they are. */ look?: number; /** What the button does, like go on. */ label: string; /** Hears which one to bring into view. */ onlook: (at: number) => void }): Along {
  const { id, name, all, at, label, onlook } = of, { now, look, pages } = lookIn(all.length, at, of.look, onlook), parts = partsOf(all), many = parts.length > 1;
  return {
    // In the middle of an episode, so the line lies on it and not between two.
    ...plays(of, label), holds: (to) => all.some(({ item }) => item.id === to), ...row(all.length, now, onlook), pages, playing: { kind: 'page', one: 'episode', id, title: name, at, length: all.length, look: look === undefined ? undefined : look + 0.5, chapters: parts, what: (to) => episodeAt(all, to, many) },
  };
}

/** How far someone is in the titles of a collection, which are seen in order: at the first they have not seen, a little way into it when they began it, or at the end. */
export function reachedIn(all: MediaView[], since: (id: string) => Facts | undefined = () => undefined, now = new Date()): number {
  const seen = (one: MediaView) => !!{ ...factsOf(one, now), ...since(one.id) }.watched, at = all.findIndex((one) => !seen(one));
  if (at < 0) return all.length;
  const { progress, duration } = all[at]!;
  return at + (progress > 0 && duration > progress ? progress / duration : 0);
}
/** All of a collection: a title is one part of it, however long it is, since not every length is known. */
export function setLine(of: Does & { all: MediaView[]; at: number; look?: number; /** What it would play is not there. */ off?: boolean; label: string; onlook: (at: number) => void }): Along {
  const { id, name, all, at, off, label, onlook } = of, { now, look, pages } = lookIn(all.length, at, of.look, onlook);
  return {
    ...plays(of, label), off, holds: (to) => all.some((one) => one.id === to), ...row(all.length, now, onlook), pages, playing: { kind: 'page', one: 'title', id, title: name, at, length: all.length, look: look === undefined ? undefined : look + 0.5, chapters: all.map((one, at) => ({ at, title: nameOf(one) })), what: (to) => titleAt(all, to) },
  };
}
export function titleAt(all: MediaView[], to: number) {
  const at = Math.min(all.length - 1, Math.max(0, Math.floor(to))), one = all[at]!, rest = all.length - at - 1, art = picturesOf(one, true)[0];
  return { id: one.id, name: nameOf(one), line: one.year ? String(one.year) : undefined, art: art && cardOf(art), at: `${at + 1} of ${all.length}`, rest: toGo(rest) };
}
/** Which one is in view, and the way back to the one someone is at. That one in view is no look, also once all of it is seen. */
export function lookIn(many: number, at: number, to: number | undefined, onlook: (at: number) => void) {
  const own = Math.min(many - 1, Math.floor(at)), look = to === own ? undefined : to;
  return { now: look ?? own, look, pages: [wayBack(look !== undefined, () => onlook(own))] };
}
/** Going along things that stand in a row: from one to the next, and to the one under a hand. */
export function row(many: number, now: number, onlook: (at: number) => void) {
  const to = (at: number) => onlook(Math.min(many - 1, Math.max(0, Math.floor(at)))), turn = (by: number) => (now + by >= 0 && now + by < many ? () => onlook(now + by) : undefined);
  return { onlook: (at?: number) => { if (at !== undefined) to(at); }, onseek: to, onback: turn(-1), onskip: turn(1) };
}

/** Time is said as time, with a minus for what is left, as over what plays. The rest is counted. */
const counts: Record<string, { is: (on: number) => string; rest: (on: number) => string }> = {
  minute: { is: (on) => clock(on * 60), rest: (on) => `−${clock(on * 60)}` },
  hour: { is: (on) => `${on} h`, rest: (on) => `−${on} h` },
  percent: { is: (on) => `${on}%`, rest: (on) => `${on}% to go` },
};
/**
 * The bar of what is one long thing and has no parts to go through: a movie not begun or seen to its end, a game in its hours, a single book in its pages.
 * It only says how far someone is, so every page has the bar in the same place.
 */
export function wholeLine({ id, name, one, at, length, play, onplay }: Does & { /** What it counts in, like `hour`. */ one: string; at: number; length: number; /** What the button says. Left out, there is none. */ play?: string }): Along {
  const { is, rest } = counts[one] ?? { is: (on: number) => `${one[0]!.toUpperCase()}${one.slice(1)} ${on}`, rest: (on: number) => toGo(on, one) }, whole = Math.max(1, Math.round(length)), far = Math.min(whole, Math.max(0, at));
  return {
    onplay: () => onplay?.(), play: onplay && play, holds: (to) => to === id, onseek: () => {}, // With nothing to play there is nothing to press, so it is only the line.
    pages: onplay ? [wayBack(false, () => {})] : [],
    playing: { kind: 'page', one, id, title: name, at: far, length: whole, what: (to) => { const on = Math.min(whole, Math.max(0, Math.round(to))); return { id: `${one} ${on}`, name, at: on ? is(on) : 'Not started', rest: on >= whole ? 'Done' : rest(whole - on) }; } },
  };
}
