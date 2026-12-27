// What is playing, all made up: a clock that runs, and what comes after it. For the small player, the one on the whole screen, and the first row in the hub.
import type { NoteContent, Playing } from '../../coastal';
import { from } from '../for-you/media';

const art = (id: string) => from(0).find((one) => one.id === id)!.wide;
const parts = (length: number, ...names: [share: number, title: string][]) => names.map(([share, title]) => ({ at: Math.round(share * length), title }));
/** Stands in for the small pictures a server makes of a film: one for each part of it, all from other titles. */
const stills = (length: number, ...shots: [share: number, id: string][]) => (at: number) => art(shots.findLast(([share]) => share * length <= at)?.[1] ?? shots[0]![1]);
/** Something to play, and what it is called among the others it comes with, like an episode in its season. */
export type Item = Playing & { short?: { name: string; line?: string } };
/** What it comes with, in order, and what that is called. */
export type Among = { title: string; list: Item[] };

export const film: Item = { id: 'night-ferry', kind: 'film', title: 'Night Ferry', art: art('night-ferry'), at: 2520, length: 6840, still: stills(6840, [0, 'night-ferry'], [0.12, 'winterkeep'], [0.27, 'night-ferry'], [0.46, 'hollow-tide'], [0.68, 'parallax-motel'], [0.86, 'saltglass']),
  chapters: parts(6840, [0, 'The last boat'], [0.12, 'Fog'], [0.27, 'Lights on the water'], [0.46, 'The second bell'], [0.68, 'Open sea'], [0.86, 'Morning']) };
export const songs: Among = { title: 'Up next', list: [['Slow Harbour', 'emberline', 214], ['Glass Weather', 'low-sun', 187], ['Paper Lanterns', 'paper-astronomers', 242], ['Room 9', 'parallax-motel', 201], ['First Frost', 'winterkeep', 226]]
  .map(([name, cover, length]) => ({ id: String(name), kind: 'song', title: String(name), line: 'June Alder', art: art(String(cover)), at: 0, length: Number(length) })) };
const lines = ['You said it only lit when someone was coming home.', 'Then someone is.', 'There’s no boat out there. I’d have heard it.', 'Listen again.'];

/** An episode as the player takes it. Minutes as the library has them. */
export const episode = ({ id, name, series, season, at, art = '', minutes = 48, left }: { id: string; name: string; series: string; season: string; at: number; art?: string; minutes?: number; left?: number }): Item => ({
  id, kind: 'film', title: series, line: `${season.replace(/^Season (?=\d)/, 'S')} E${at + 1}  ${name}`, art, short: { name, line: `Episode ${at + 1}` }, ...run(minutes, left),
  still: art ? () => art : undefined,
  chapters: parts(minutes * 60, [0, 'Before'], [0.05, 'Opening'], [0.07, name], [0.96, 'Credits']),
  segments: [['Recap', 0, 0.05], ['Intro', 0.05, 0.07], ['Outro', 0.96, 1]].map(([type, start, end]) => ({ type: String(type), start: Math.round(Number(start) * minutes * 60), end: Math.round(Number(end) * minutes * 60) })),
});
/** How long it is and where you are in it, in seconds. */
export const run = (minutes: number, left?: number) => ({ at: left ? Math.max(0, Math.round((minutes - left) * 60)) : 0, length: Math.round(minutes * 60) });

/** Seconds before the end when the next episode is offered. */
const NEXT = 45;
/** Whether anything plays, and has the whole screen. */
export type Door = { on: boolean; whole: boolean };

/** Make it while a component is being made. */
export class Playback {
  #now = $state.raw<Item>(film);
  #among = $state.raw<Among>();
  #door: Door;
  /** It is still drawn on the whole screen, while its picture goes back into the small player. */
  there = $state(false);
  /** Who has the controls, when that is someone else. */
  host = $state<string>();
  muted = $state(false);
  subtitles = $state('English');
  sound = $state('English');
  quality = $state('Original');
  /** Asked to stay with the credits of this one. */
  #stays = $state<string>();
  #tick = setInterval(() => {
    const now = this.playing;
    if (!now || now.paused) return;
    if (now.at + 1 < now.length) this.seek(now.at + 1);
    else if (this.next) this.skip();
    else this.#now = { ...now, at: now.length, paused: true };
  }, 1000);

  /** The two can be kept by someone else, like the panel to try things. */
  constructor(door?: Door) {
    const own = $state({ on: false, whole: false });
    this.#door = door ?? own;
    // Whoever asks for the whole screen, there is something on it.
    $effect.pre(() => { if (this.#door.whole) { this.there = true; this.#door.on = true; } });
    $effect(() => () => clearInterval(this.#tick));
  }
  get playing(): Item | undefined { return this.#door.on ? this.#now : undefined; }
  /** The last thing that played, which stays drawn while its picture leaves. */
  get last(): Item { return this.#now; }
  get whole() { return this.#door.whole; }

  /** What it comes with, like the season. */
  readonly among = $derived(this.#among);
  readonly #place = $derived(this.#among?.list.findIndex(({ id }) => id === this.#now.id) ?? -1);
  readonly next = $derived.by((): Item | undefined => { const list = this.#among?.list; return list && (this.#now.kind === 'song' ? list[(this.#place + 1) % list.length] : list[this.#place + 1]); });
  readonly words = $derived(this.subtitles === 'Off' || this.#now.kind === 'song' ? undefined : [...lines, undefined][Math.floor(this.#now.at / 4) % (lines.length + 1)]);
  /** Near the end of an episode, the next one. Only on the whole screen, where someone is looking. */
  readonly offer = $derived.by((): NoteContent[] => {
    const now = this.playing, next = this.next;
    if (!this.whole || !now || now.kind === 'song' || !next || this.host || this.#stays === now.id || now.length - now.at > NEXT) return [];
    return [{ id: `next-${next.id}`, title: 'Next episode', line: next.line, art: next.art, left: Math.max(0, now.length - now.at), actions: [{ text: 'Play now', icon: 'play', tone: 'success', run: this.skip }, { text: 'Stay', icon: 'close', run: this.stay }] }];
  });

  /** A song goes on to others, so it always comes with some. */
  start = (what: Item, among = what.kind === 'song' ? { ...songs, list: [what, ...songs.list.filter(({ id }) => id !== what.id)] } : undefined) => { this.#now = { ...what }; this.#among = among; this.#stays = this.host = undefined; this.#door.on = true; };
  #go(what: Item | undefined) { if (what) { this.#now = { ...what }; this.#stays = undefined; } }
  /** Another one of those it comes with. */
  pick = (id: string) => this.#go(this.#among?.list.find((one) => one.id === id));
  flip = () => { const now = this.#now; this.#now = { ...now, paused: !now.paused, at: now.at >= now.length ? 0 : now.at }; };
  seek = (at: number) => { this.#now = { ...this.#now, at }; };
  skip = () => this.#go(this.next && { ...this.next, at: 0 });
  /** Back to its start, or right at the start to the one before. */
  back = () => { if (this.#now.at > 5) this.seek(0); else this.#go(this.#among?.list.at(this.#place - 1)); };
  stay = () => { this.#stays = this.#now.id; };
  stop = () => { this.#door.whole = this.#door.on = false; };
  full = () => { this.#door.whole = true; };
  leave = () => { this.#door.whole = false; };
  /** In the hub it is the first thing going on. */
  get row(): NoteContent[] {
    const now = this.playing;
    return now ? [{ id: `playing-${now.id}`, title: now.title, line: now.line ?? 'Playing', art: now.art, done: now.at / now.length, actions: [
      { text: now.paused ? 'Play' : 'Pause', icon: now.paused ? 'play' : 'pause', run: this.flip }, { text: 'Stop', icon: 'exit', run: this.stop }] }] : [];
  }
}
