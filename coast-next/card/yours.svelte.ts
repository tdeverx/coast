// What you do with a title from its menu, and what is then known about it. Every card of that title reads the same one, so its badges follow at once.
import type { Facts } from './badges';

/** What stands on the card, and what only its menu has to know. */
export type Yours = Facts & {
  /** The last time you watched or listened to it. */
  last?: Date;
  /** Watching it again, since then. */
  again?: Date;
  planned?: Date;
  paused?: boolean;
  /** Dropped: out of what you are in the middle of. */
  hidden?: boolean;
  /** Up next, because it follows on what you finished or because you put it there. */
  queued?: boolean;
  collected?: boolean;
  liked?: boolean;
  reaction?: string;
  version?: string;
  subtitles?: string;
  /** In the library, but nothing to play yet. */
  pending?: boolean;
  /** Everything asked for of it, by you or by others. Without it, the one the badge speaks of. */
  requests?: Asked[];
  /** A game: every time through it, and the one the menu is about. */
  rounds?: Round[];
  round?: string;
  platform?: string;
  edition?: string;
  /** A book or a comic: where you are, and of how many pages. */
  page?: number;
  pages?: number;
  reading?: Reading;
  /** Music from a service that Coast has not looked up yet. */
  unknown?: boolean;
  /** Each time it was watched, read, listened to or played. Without it, what `pastOf` makes up. */
  past?: Past[];
  /** What an admin wrote over what the providers say. */
  written?: Written;
};
export type Asked = { id: string; seasons: number[]; server: string; sharp: boolean; state: 'asked' | 'coming' | 'ready' | 'declined'; by: string; yours: boolean };
export type Round = { id: string; platform: string; state: 'planned' | 'playing' | 'paused' | 'done' | 'dropped'; done: number; since: Date; again?: boolean };
export type Reading = 'planned' | 'reading' | 'paused' | 'done' | 'dropped';
export type Past = { id: string; what: string; when?: Date; from?: string; note?: string };
export type Written = { name?: string; story?: string; poster?: string; backdrop?: string; locked: string[] };

export class Mine {
  /** Kept for as long as the page is open. In Coast it comes from the server. */
  #changed = $state.raw<Record<string, Yours>>({});
  /** You can only be in one thing at a time. */
  checkedIn = $state.raw<{ id: string; what: string }>();
  /** The title behind your profile. */
  behind = $state<string>();
  lists = $state.raw<{ name: string; ids: string[] }[]>([{ name: 'Winter evenings', ids: ['low-sun'] }, { name: 'With Rowan', ids: [] }]);

  /** Only what you changed yourself. What is there but `undefined` was taken away. */
  of = (id: string): Yours => this.#changed[id] ?? {};
  set = (id: string, change: Yours) => { this.#changed = { ...this.#changed, [id]: { ...this.#changed[id], ...change } }; };

  /** Seen to the end, so there is nothing left of it. */
  watched = (id: string, last = new Date()) => {
    this.set(id, { watched: true, last, left: undefined, behind: undefined, queued: false, paused: false });
    if (this.checkedIn?.id === id) this.checkedIn = undefined;
  };
  /** Another time through a game, which the menu is then about. */
  begun = (id: string, now: Yours, { again = false, platform = now.platform ?? 'PC', since = new Date(), state = 'playing' as Round['state'] } = {}) => {
    const rounds = now.rounds ?? [], one: Round = { id: `round-${rounds.length + 1}`, platform, state, done: state === 'done' ? 100 : 0, since, again };
    this.set(id, { rounds: [one, ...rounds], round: one.id, ...(again && { again: since }) });
  };
  /** A game played to the end: the time through it that is going on, or one made for it. */
  played = (id: string, now: Yours, last = new Date()) => {
    const rounds = now.rounds ?? [], going = rounds.find((one) => one.id === now.round) ?? rounds[0];
    if (going && going.state !== 'done') this.set(id, { rounds: rounds.map((one) => (one === going ? { ...one, state: 'done', done: 100 } : one)), watched: true, last, again: undefined });
    else { this.begun(id, now, { since: last, state: 'done', again: !!going }); this.set(id, { watched: true, last, again: undefined }); }
  };
  /** One request answered, or taken back with `undefined`. The badge follows the one that is furthest along. */
  answer = (id: string, all: Asked[], request: string, state?: Asked['state']) => {
    const requests = all.flatMap((one) => (one.id !== request ? [one] : state ? [{ ...one, state }] : []));
    const order = ['ready', 'coming', 'asked', 'declined'] as const;
    this.set(id, { requests, request: order.find((one) => requests.some(({ state }) => state === one)) });
  };
  /** In the list, or out of it again. */
  list = (name: string, id: string) => {
    this.lists = this.lists.map((list) => (list.name !== name ? list : { name, ids: list.ids.includes(id) ? list.ids.filter((one) => one !== id) : [...list.ids, id] }));
  };
  /** A new one, with this title in it. False when there is one by that name. */
  begin = (name: string, id: string) => {
    if (this.lists.some((list) => list.name.toLowerCase() === name.toLowerCase())) return false;
    this.lists = [{ name, ids: [id] }, ...this.lists];
    return true;
  };
}
export const mine = new Mine();
