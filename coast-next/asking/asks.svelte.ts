// What was asked for and how far it is. All made up, and shared by every idea, so what is sent in one is there in the next.
import { lasts, type Face, type NoteContent } from '../../coastal';
import { from } from '../for-you/media';
import { face } from '../hub-rows/going.svelte';

export const film = (id: string) => from(0).find((title) => title.id === id)!;
export { face };
export const show = film('winterkeep'), movie = film('low-sun');
export type Season = { number: number; name: string; line: string; art: string; /** Why it cannot be asked for. */ why?: 'here' | 'asked' | 'later'; who?: Face };
/** Each season has a poster of its own. The made-up titles lend them. */
export const seasons: Season[] = [
  { number: 1, name: 'Season 1', line: 'In your library', art: film('winterkeep').tall!, why: 'here' },
  { number: 2, name: 'Season 2', line: 'In your library', art: film('understory').tall!, why: 'here' },
  { number: 3, name: 'Season 3', line: 'June asked', art: film('night-ferry').tall!, why: 'asked', who: face('June') },
  { number: 4, name: 'Season 4', line: '8 episodes', art: film('hollow-tide').tall!, },
  { number: 5, name: 'Season 5', line: '8 episodes', art: film('saltglass').tall! },
  { number: 6, name: 'Season 6', line: '12 March', art: film('paper-astronomers').tall! },
];
export const said = (picks: number[]) => (!picks.length ? 'No seasons' : picks.length === 1 ? `Season ${picks[0]}` : `Seasons ${picks.slice(0, -1).join(', ')} and ${picks.at(-1)}`);

/** From asked to here. */
export const steps = ['Waiting for a yes', 'Approved', 'On its way', 'Ready to watch'] as const;
export type Asked = { id: string; name: string; what: string; tall: string; wide: string; step: number; /** Of the download. */ done?: number; no?: string; fresh?: boolean; ends?: NoteContent['ends'] };
const asked = (id: string, what: string, step: number, more: Partial<Asked> = {}): Asked => { const { name, tall, wide } = film(id); return { id, name, what, tall: tall!, wide: wide!, step, ...more }; };
/** How sharp its picture is, from 0 to 1. */
export const clearOf = ({ step, done = 0 }: Pick<Asked, 'step' | 'done'>) => [0, 0.3, 0.45 + done * 0.4, 1][step]!;
/** The same in a word or two, for under a small poster. */
export const shortOf = ({ step, done, no }: Asked) => (no ? 'Not now' : step === 2 && done ? `${Math.round(done * 100)}% here` : ['Waiting', 'Approved', 'On its way', 'Ready'][step]!);

export type Wanting = { id: string; who: string; name: string; what: string; tall: string; wide: string; room: string; watched: string; since: string };
const wanting = (id: string, who: string, what: string, room: string, since: string): Wanting => { const { name, tall, wide } = film(id); return { id, who, name, what, tall: tall!, wide: wide!, room, since, watched: { June: 'Watched 12 of the last 14', Rowan: 'Watched 3 of the last 9', Pip: 'First request' }[who]! }; };

const mine = () => [
  asked('emberline', 'Movie', 3), asked('parallax-motel', 'Season 1', 2, { done: 0.64 }), asked('kestrel-station', 'Season 3', 1),
  asked('amber-route', 'Movie', 0), asked('glasshouse-nine', 'Seasons 1 and 2', 0, { no: 'No room right now' }),
];
const waits = () => [
  wanting('winterkeep', 'June', 'Seasons 4 and 5', '38 GB', 'Asked today'), wanting('parallax-motel', 'Rowan', 'Season 1, 4K', '61 GB', 'Asked yesterday'),
  wanting('low-sun', 'June', 'Movie', '9 GB', 'Asked on Tuesday'), wanting('understory', 'Pip', 'Season 1', '17 GB', 'Asked on Monday'), wanting('emberline', 'June', 'Movie', '12 GB', 'Asked on Monday'),
];

export class Asks {
  /** A movie in place of a show, for the ideas that differ. */
  movie = $state(false);
  picks = $state<number[]>([4, 5]);
  sharp = $state(false);
  left = $state(3);
  mine = $state<Asked[]>(mine());
  /** The one that is followed in 6, 7 and 8. */
  step = $state(0);
  done = $state(0);
  waits = $state<Wanting[]>(waits());
  get title() { return this.movie ? movie : show; }
  get what() { return this.movie ? 'Movie' : said(this.picks); }
  get cost() { return this.movie ? 1 : this.picks.length; }
  get short() { return this.cost > this.left; }
  #timer?: ReturnType<typeof setTimeout>;
  flip = (season: Season) => { if (!season.why) this.picks = (this.picks.includes(season.number) ? this.picks.filter((one) => one !== season.number) : [...this.picks, season.number]).sort(); };
  /** On top of your own list, and for a few seconds it can be taken back. */
  send = (what = this.what) => {
    clearTimeout(this.#timer);
    const { id, name, tall, wide } = this.title, over = lasts.undo * 1000 * 2;
    this.mine = [{ id: 'new', name, what: this.sharp ? `${what}, 4K` : what, tall: tall!, wide: wide!, step: 0, fresh: true, ends: { at: performance.now() + over, over } }, ...this.mine.filter((one) => one.id !== 'new' && one.id !== id)];
    this.#timer = setTimeout(() => { this.mine = this.mine.map((one) => (one.id === 'new' ? { ...one, ends: undefined } : one)); }, over);
  };
  change = () => { this.mine = this.mine.map((one) => (one.id === 'new' ? { ...one, what: this.sharp ? `${this.what}, 4K` : this.what } : one)); };
  drop = (id: string) => { this.mine = this.mine.filter((one) => one.id !== id); };
  again = (id: string) => { this.mine = this.mine.map((one) => (one.id === id ? { ...one, no: undefined, step: 0 } : one)); };
  answer = (ids: string[]) => { this.waits = this.waits.filter(({ id }) => !ids.includes(id)); };
  /** What was just answered, and for a few seconds it can be taken back. */
  last = $state.raw<{ says: string; who: string; no?: boolean; ends: NoteContent['ends']; before: Wanting[] }>();
  #late?: ReturnType<typeof setTimeout>;
  settle = (ids: string[], says: string, no?: boolean) => {
    clearTimeout(this.#late);
    const over = lasts.undo * 1000 * 2, before = this.waits, who = `${before.find(({ id }) => ids.includes(id))!.who} knows`;
    this.answer(ids);
    this.last = { says, who, no, before, ends: { at: performance.now() + over, over } };
    this.#late = setTimeout(() => { this.last = undefined; }, over);
  };
  takeBack = () => { clearTimeout(this.#late); if (this.last) this.waits = this.last.before; this.last = undefined; };
  /** One request a step further. */
  advance = (id: string) => {
    this.mine = this.mine.map((one) => {
      if (one.id !== id) return one;
      if (one.step === 2 && (one.done ?? 0) < 0.9) return { ...one, done: Math.min(1, (one.done ?? 0) + 0.32) };
      const step = (one.step + 1) % steps.length;
      return { ...one, step, done: step === 2 ? 0.28 : undefined, fresh: undefined, ends: undefined };
    });
  };
  /** One step further, and from the last back to the first. The download takes a few of them. */
  next = () => {
    if (this.step === 2 && this.done < 0.9) this.done = Math.min(1, this.done + 0.32);
    else { this.step = (this.step + 1) % steps.length; this.done = this.step === 2 ? 0.28 : 0; }
  };
  /** As it was at first, for another idea. */
  reset = () => { this.picks = [4, 5]; this.sharp = false; this.step = 1; this.done = 0; this.left = 3; clearTimeout(this.#timer); this.mine = mine(); this.waits = waits(); clearTimeout(this.#late); this.last = undefined; };
}
