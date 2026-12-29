// What the hub is on, and what it knows. The side and the pill read the same one, so every page that has a hub has this hub.
import type { Snippet } from 'svelte';
import type { NoteContent } from '../../coastal';
import type { Beside } from '../../coastal/studio';
import type { Kind } from '../card/badges';
import { History } from '../activity/history.svelte';
import { Friends } from '../friends/friends.svelte';
import { Going } from '../hub-rows/going.svelte';
import { themesOf, type Themes } from '../materials/themes.svelte';
import { Settings } from '../settings/list.svelte';
import { Mine } from '../settings/mine.svelte';
import { Running } from '../settings/running.svelte';
import { people } from './people';

class Door { open = $state(false); }
/** Backstage has an activity of its own. */
export type HubPlace = 'settings' | 'activity' | 'backstage' | 'friends' | 'party';

export class Hub {
  who = $state(false);
  #me = $state('morgan');
  /** What is yours beside your settings, and what an admin looks after. */
  mine = new Mine();
  running = new Running();
  /** What everything can be made of. */
  themes: Themes;
  /** The page it is on, when it is not on its own rows. */
  place = $state<HubPlace>();
  /** How far into that place: in the settings a tab and what is open in it, in Backstage its activity, with the friends whose page it is, with a party its film. */
  at = $state.raw<string[]>([]);
  /** Set by a page that can show a kind of card while it is set up. Without it only its options are shown. */
  makes?: (kind: Kind) => void;
  /** Opens one of someone's own automations as a page. Without it they are only listed. */
  opens?: (id: string) => void;
  /** Which of those is open. The hub stays in use next to it, where there is room for both. */
  along = $state<string>();
  /** What the page has for the top corner, like how to look at it. */
  corner = $state.raw<Snippet>();
  /** What goes with that, on a line of its own where there is no room beside it. */
  below = $state.raw<Snippet>();
  /** The page is a canvas that goes on under the sidebar, so nothing is blurred or dark behind that. */
  canvas = $state(false);
  #beside = $state.raw<Beside>();
  /** Where the hub was before that, to go back to. */
  #was = $state.raw<{ open: boolean; place?: HubPlace; at: string[] }>();
  /** The room the pill takes at rest, and with its buttons, for what stands left of it in other layers. */
  rest = $state(0);
  room = $state(0);
  /** The pill takes the whole width for a moment. */
  over = $state(false);
  // Joss's invite is told in the pill and stands in the hub, so yes in one is yes in the other.
  history = new History(() => this.admin, () => this.going.accept('night-ferry', ['Joss', 'Devi']));
  going = new Going(this.running, (film) => { if (film === 'night-ferry') this.history.joined(); });
  friends = new Friends(this.going, (id) => this.meet(id));
  /** Got to a friend by way of the page with everyone, so that is where back leads. */
  #through = false;
  looked = $state({ activity: this.history.now - 60 * 60_000, backstage: this.history.now - 60 * 60_000 });
  /** Whose activity is in sight, yours or the server's. */
  readonly feed = $derived(this.place === 'activity' ? 'activity' : this.place === 'backstage' && this.at[0] === 'activity' ? 'backstage' : undefined);
  /** What came since you last saw each. What waits for an answer stays in there, but once seen it is not new. */
  readonly news = $derived({ activity: this.history.own.filter(({ at }) => at > this.looked.activity).length, backstage: this.history.backstage.filter(({ at }) => at > this.looked.backstage).length });
  /** Requests wait for an answer on the hub's own rows of whoever has them there, so they count as yours, and not Backstage too. */
  readonly #asked = $derived(this.running.people.me.role === 'owner' ? this.running.open : 0);
  /** Coast wants to know about these before it takes them away. */
  readonly #unsure = $derived(this.running.people.me.role === 'owner' ? 0 : this.running.unsure.length);
  /** For the pill: what is new and what waits on your own rows, each once. */
  readonly count = $derived(this.news.activity + this.#asked + this.#unsure);
  /** The same for Backstage, on its row and on its pill. The server's news is not yours, even when you run it. */
  readonly behind = $derived(this.news.backstage - (this.#asked && this.history.backstage.filter(({ at, note }) => at > this.looked.backstage && note.id === 'rowan').length) + this.running.waits - this.#asked);
  /** What always stands first, and the rest of what is going on. */
  readonly pinned = $derived(this.going.pinned(this.running.people.me.role, this.behind, () => this.go('backstage')));
  readonly rows = $derived(this.going.notes(this.running.people.me.role, () => this.into(['requests'])));
  /** What the rows of the settings say at their end, beside what is set there. */
  get says() { return { appearance: this.themes.now?.name ?? 'Your own', services: this.mine.differs.length ? `${this.mine.differs.length} don’t match` : 'All match' }; }
  readonly managed = $derived(people.find((person) => person.id === this.me)?.line === 'Managed');
  /** An invite nobody answered. The pill keeps its clock. */
  readonly invite = $derived.by((): NoteContent | undefined => this.history.moments.find(({ note }) => note.left && !this.history.notes.some(({ id }) => id === note.id))?.note);
  #door: { open: boolean };
  /** Opens the page of a title. Without it a title is only shown. */
  shows?: (id: string) => void;
  /** Hears what you feel about what is on, for whoever shows it over the film. */
  feels?: (sign: string) => void;

  /** `door` is whatever already knows whether it is open. `settings` are shared with the search. */
  constructor(public settings = new Settings(), door: { open: boolean } = new Door()) { this.themes = themesOf(settings); this.#door = door; this.going.see = this.party; this.going.ongone = (film) => { if (this.place === 'party' && this.at[0] === film) this.home(); }; }
  get me() { return this.#me; }
  set me(me) {
    if (me === this.#me) return;
    this.#me = me; this.at = [];
    const { people, automations } = this.running;
    people.you = me;
    automations.as = people.me.role === 'owner' ? 'owner' : 'admin';
    if (!this.admin && this.place === 'backstage') this.place = undefined;
  }
  /** Looks after the server, all of it or a part. */
  get admin() { return this.running.people.me.role !== 'member'; }
  get status() { return this.settings.status; }
  set status(status) { this.settings.status = status; }
  get open() { return this.#door.open; }
  set open(open) { this.#door.open = open; if (open) return; this.who = false; this.place = undefined; this.at = []; const it = this.#beside; this.#beside = undefined; it?.gone?.(); }
  /** Whatever is on the page puts its options here, and the sidebar opens with them. Another `id` takes their place, and without any the hub is again as it was before. Activity and Settings still come over it. */
  get beside() { return this.#beside; }
  set beside(beside) {
    const before = this.#beside;
    this.#beside = beside;
    if (beside) {
      if (before?.id === beside.id) return;
      if (!before) this.#was = { open: this.open, place: this.place, at: this.at };
      this.open = true; this.who = false; this.home();
    } else if (before && !this.place) {
      if (this.#was?.open) { this.place = this.#was.place; this.at = this.#was.at; } else this.open = false;
    }
  }
  flip = () => { if (this.place === 'party') this.at = this.at.slice(0, 1); this.open = !this.open; };
  /** The pill beside the strip: in a party it brings that first, and pressed again the whole sidebar. */
  press = () => { const { inside } = this.going; if (inside && !this.open && this.place !== 'party' && this.settings.now.parties) this.party(inside.film); else this.flip(); };
  close = () => { this.open = false; };
  go = (to: HubPlace) => { this.place = this.place === to ? undefined : to; this.at = []; this.who = false; };
  /** The same page beside the strip, while the hub stays closed. Pressed again it goes. Open the hub and it is there. */
  peek = (to: HubPlace, at: string[] = []) => { const same = this.place === to && this.at[0] === at[0]; this.#through = false; this.place = same ? undefined : to; this.at = same ? [] : at; };
  /** Back to its own rows. */
  home = () => { this.place = undefined; this.at = []; };
  /** Set while the settings stand among its own rows. The settings button then leads there, and back from one of them does too. */
  inline = $state.raw<() => void>();
  /** What the settings button does. */
  set = () => { if (!this.inline) return this.go('settings'); this.home(); this.who = false; this.inline(); };
  /** Straight to somewhere in the settings. */
  into = (at: string[]) => { this.open = true; this.who = false; this.place = 'settings'; this.at = at; };
  /** The page of a friend, or without an id the one with everyone. */
  meet = (id?: string) => { this.#through = this.open && this.place === 'friends' && (this.#through || !this.at.length); this.open = true; this.who = false; this.place = 'friends'; this.at = id ? [id] : []; };
  /** The page of the party for a film, in the sidebar, or beside the strip while that is closed. */
  party = (film: string) => { this.who = false; this.place = 'party'; this.at = [film]; };
  /** Beside the strip a party you are in starts with who is there. This is for the rest. */
  more = () => { this.at = [this.at[0]!, 'more']; };
  /** Whose page is open. */
  readonly friend = $derived(this.place === 'friends' ? this.at[0] : undefined);
  /** From what is beside the page back to where the hub was. */
  readonly return = $derived(this.#beside && !this.place && this.#was?.open ? () => { const it = this.#beside; this.beside = undefined; it?.gone?.(); } : undefined);
  /** One step out: what is open in its page, the page, then the hub. */
  out = () => { if (this.inline && this.place === 'settings' && this.at.length === 1) this.home(); else if (this.at.length > (this.place === 'party' ? 1 : 0) && (this.place !== 'friends' || this.#through)) this.at = this.at.slice(0, -1); else if (this.place) this.home(); else if (this.return) this.return(); else this.open = false; };
  stop() { this.history.stop(); }
}
