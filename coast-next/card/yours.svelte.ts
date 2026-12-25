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
};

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
