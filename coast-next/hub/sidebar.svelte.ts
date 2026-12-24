// What the hub is on, and what it knows. The side and the pill read the same one, so every page that has a hub has this hub.
import type { NoteContent } from '../../coastal';
import { History } from '../activity/history.svelte';
import { Going } from '../hub-rows/going.svelte';
import { Settings } from '../settings/list.svelte';
import { people } from './people';

class Door { open = $state(false); }
/** Backstage has an activity of its own. */
export type HubPlace = 'settings' | 'activity' | 'backstage';
/** Who runs the server, as themselves and as the server. */
const runs = ['morgan', 'backstage'];

export class Hub {
  who = $state(false);
  me = $state('morgan');
  /** The page it is on, when it is not on its own rows. */
  place = $state<HubPlace>();
  /** The room the pill takes at rest, and with its buttons, for what stands left of it in other layers. */
  rest = $state(0);
  room = $state(0);
  /** The pill takes the whole width for a moment. */
  over = $state(false);
  history = new History(() => runs.includes(this.me));
  going = new Going();
  looked = $state({ activity: this.history.now - 60 * 60_000, backstage: this.history.now - 60 * 60_000 });
  /** The activity of whoever is in use. The server's is not yours, even when you run it. */
  readonly told = $derived(this.me === 'backstage' ? 'backstage' : 'activity');
  /** What came since you last saw each. What waits for an answer stays in there, but once seen it is not new. */
  readonly news = $derived({ activity: this.history.own.filter(({ at }) => at > this.looked.activity).length, backstage: this.history.backstage.filter(({ at }) => at > this.looked.backstage).length });
  readonly count = $derived(this.news[this.told]);
  /** Going Backstage with something new there opens on it. */
  readonly rows = $derived(this.going.notes(this.me, this.news.backstage, () => { if (this.news.backstage) this.place = 'backstage'; this.me = 'backstage'; }));
  readonly managed = $derived(people.find((person) => person.id === this.me)?.line === 'Managed');
  /** An invite nobody answered. The pill keeps its clock. */
  readonly invite = $derived.by((): NoteContent | undefined => this.history.moments.find(({ note }) => note.left && !this.history.notes.some(({ id }) => id === note.id))?.note);
  #door: { open: boolean };

  /** `door` is whatever already knows whether it is open. `settings` are shared with the search. */
  constructor(public settings = new Settings(), door: { open: boolean } = new Door()) { this.#door = door; }
  get status() { return this.settings.status; }
  set status(status) { this.settings.status = status; }
  get open() { return this.#door.open; }
  set open(open) { this.#door.open = open; if (!open) { this.who = false; this.place = undefined; } }
  flip = () => { this.open = !this.open; };
  close = () => { this.open = false; };
  go = (to: HubPlace) => { this.place = this.place === to ? undefined : to; this.who = false; };
  /** One step out: its page, then the hub. */
  out = () => { if (this.place) this.place = undefined; else this.open = false; };
  stop() { this.history.stop(); }
}
