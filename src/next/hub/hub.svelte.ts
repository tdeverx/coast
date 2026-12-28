// What the hub is on, and what it knows. The side, the strip and the pill read the same one.
import { api } from '#lib/ui/client.js';
import { Friends } from './friends.svelte';
import { Going } from './going.svelte';
import { Planning } from '../planning/planning.svelte';
import { Requests } from '../requests/requests.svelte';
import type { History } from '../notes/history.svelte';
import type { SessionUser } from '#lib/server/auth/index.js';
import type { Yours } from '../settings/yours.svelte';
import type { Themes } from '../settings/themes.svelte';

import type { Someone } from '../makers/leads.svelte';

export type HubPlace = 'settings' | 'activity' | 'friends' | 'party' | 'person' | 'backstage' | 'requests' | 'planning' | 'list';
/** What whoever looks may see and do. */
export type May = { social: boolean; parties: boolean; /** Parties for later, with friends who are asked first. */ planning: boolean; requests: boolean; admin: boolean };
type Kept = { miniSidebar?: boolean; pinnedFriends?: string[] };

export class Hub {
  open = $state(false);
  /** The switcher has the whole side. */
  who = $state(false);
  /** The page it is on, when it is not on its own rows. */
  place = $state<HubPlace>();
  /** How far into that place: in the settings what is open, with the friends whose page it is, with a party which one, with requests each page on the way there. */
  at = $state.raw<string[]>([]);
  /** The room the pill takes at rest, and with its buttons, for what stands left of it in other layers. */
  rest = $state(0);
  room = $state(0);
  /** The strip beside the closed hub can be used, so what is about the server comes out of its pill there. */
  strip = $state(false);
  /** The pill takes the whole width for a moment. */
  over = $state(false);
  /** What the account keeps, and what was changed here since. */
  #kept = $state.raw<Kept>({});
  #last: Promise<unknown> = Promise.resolve();
  /** It could not be kept the last time. */
  failed = $state(false);
  readonly may: () => May;
  readonly told: () => History | undefined;
  friends: Friends;
  going: Going;
  requests: Requests;
  planning: Planning;
  /** Got to a friend by way of the page with everyone, so that is where back leads. */
  #through = false;

  /** `me` is the id of whoever looks, `may` what they may see. `told` is what Coast told them, once that is known. `leads` opens a page outside the hub. */
  constructor(me: () => string | undefined, may: () => May, told: () => History | undefined, leads: { backstage: () => void },
    /** Their own settings, and who they are, for the settings pages. */
    readonly settings: Yours, readonly user: () => SessionUser | undefined,
    /** What everything is made of, and the themes there are. */
    readonly themes: Themes) {
    this.may = may; this.told = told;
    this.requests = new Requests(may, () => void this.going.read());
    this.planning = new Planning(may, me, (...at) => this.plan(...at), (id) => { if (this.place === 'planning' && this.at[0] === `party:${id}`) this.home(); });
    this.going = new Going(may, me, { ...leads, requests: (at) => this.ask(...(at ?? [may().admin ? 'people' : 'list'])) });
    this.going.see = this.party; this.going.ongone = (id) => { if (this.place === 'party' && this.at[0] === id) this.home(); };
    this.friends = new Friends(me, () => this.pins, (pins) => this.#keep({ pinnedFriends: pins }), (id) => this.meet(id),
      { join: (id) => void this.going.along(id), inside: (id) => !may().parties || this.going.with(id) });
  }

  /** What the account says, when it is read again. */
  take(kept: Kept | undefined) { this.#kept = { miniSidebar: kept?.miniSidebar, pinnedFriends: kept?.pinnedFriends }; }
  #keep(part: Kept) {
    this.#kept = { ...this.#kept, ...part };
    // One after the other, so the last one set is the one that stays.
    this.#last = this.#last.then(() => api('settings', part)).then(() => { this.failed = false; }, () => { this.failed = true; });
  }
  get pins() { return this.#kept.pinnedFriends ?? []; }
  /** What the settings saved, of what the hub keeps too. */
  saved(part: Kept) { this.#kept = { ...this.#kept, ...('miniSidebar' in part ? { miniSidebar: part.miniSidebar } : {}), ...('pinnedFriends' in part ? { pinnedFriends: part.pinnedFriends } : {}) }; }
  /** The strip of friends beside the closed hub. There until someone turns it off. */
  get rail() { return this.#kept.miniSidebar ?? true; }
  set rail(on) { this.#keep({ miniSidebar: on }); }

  /** What came since Activity was last seen. */
  get news() { return this.told()?.news.activity ?? 0; }
  /** What always stands first, and the rest of what is going on. */
  get pinned() { const told = this.told(); return this.going.pinned(told?.news.backstage, told?.needs); }
  get rows() { return this.going.notes(); }
  /** Whose page is open. */
  readonly friend = $derived(this.place === 'friends' ? this.at[0] : undefined);

  flip = () => { if (this.place === 'party') this.at = this.at.slice(0, 1); this.open = !this.open; if (!this.open) this.#shut(); };
  /** The pill beside the strip: in a party it brings that first, and pressed again the whole hub. */
  press = () => { const { inside } = this.going; if (inside && !this.open && this.place !== 'party') this.party(inside.id); else this.flip(); };
  close = () => { this.open = false; this.#shut(); };
  #shut() { this.who = false; this.place = undefined; this.at = []; }
  go = (to: HubPlace) => { this.place = this.place === to ? undefined : to; this.at = []; this.who = false; if (this.place === 'activity' || this.place === 'backstage') void this.told()?.refresh(); };
  /** The same page beside the strip, while the hub stays closed. Pressed again it goes. */
  peek = (to: HubPlace, at: string[] = []) => { const same = this.place === to && this.at[0] === at[0]; this.#through = false; this.place = same ? undefined : to; this.at = same ? [] : at; };
  /** Backstage's own activity beside the strip, read again. */
  serve = () => { this.peek('backstage'); if (this.place === 'backstage') void this.told()?.refresh(); };
  /** What Coast told them, in the open hub. What it told whoever runs it stands beside the strip, next to its own pill, while that is there. */
  hear = (side: 'activity' | 'backstage') => { if (side === 'backstage' && this.strip && !this.open) { if (this.place !== side) this.serve(); return; } this.open = true; this.who = false; this.place = side; this.at = []; };
  /** A page of the settings, by where it is in them. */
  set = (at: string[]) => { this.open = true; this.who = false; this.place = 'settings'; this.at = at; };
  /** Back to its own rows. */
  home = () => { this.place = undefined; this.at = []; };
  /** The page of a friend, or without an id the one with everyone. */
  meet = (id?: string) => { this.#through = this.open && this.place === 'friends' && (this.#through || !this.at.length); this.open = true; this.who = false; this.place = 'friends'; this.at = id ? [id] : []; };
  /** Someone from a cast, for as long as the page is there. What is known of them already stands at the top at once. */
  someone = $state.raw<Someone>();
  person = (someone: Someone) => { this.#through = false; this.someone = someone; this.open = true; this.who = false; this.place = 'person'; this.at = [String(someone.id)]; };
  /** The page of a party, in the hub, or beside the strip while that is closed. */
  party = (id: string) => { this.who = false; this.place = 'party'; this.at = [id]; };
  /** Beside the strip a party you are in starts with who is there. This is for the rest. */
  more = () => { this.at = [this.at[0]!, 'more']; };
  /** A page about requests, with those before it that back leads to. */
  ask = (...at: string[]) => { this.open = true; this.who = false; this.place = 'requests'; this.at = at; };
  /** A party for later: the questions it asks, or the page of one everyone is asked to. */
  plan = (...at: string[]) => { this.open = true; this.who = false; this.place = 'planning'; this.at = at; };
  /** The list that is being made or changed. */
  list = () => { this.open = true; this.who = false; this.place = 'list'; this.at = []; };
  /** One step out: what is open in its page, the page, then the hub. */
  out = () => { if (this.at.length > (this.place === 'party' || this.place === 'person' || this.place === 'requests' || this.place === 'planning' ? 1 : 0) && (this.place !== 'friends' || this.#through)) this.at = this.at.slice(0, -1); else if (this.place) this.home(); else this.close(); };
  /** Reads what is going on for as long as the hub or its strip can be seen. `strip` says whether that is there. Gives back how to stop. */
  #looked = 0;
  /** The side opens: what it shows is read again, unless it just was. Closed, nothing reads it, so it can be half a minute and more behind. */
  fresh() {
    if (Date.now() - this.#looked < 5000) return;
    this.#looked = Date.now();
    void this.going.read(); void this.planning.read();
    if (this.may().social) void this.friends.read();
  }
  watch = (strip: () => boolean) => {
    this.#looked = Date.now();
    const seen = () => this.open || strip(), { social } = this.may();
    const stops = [this.going.watch(seen, () => this.open), this.planning.watch(seen, () => this.open && this.place === 'planning'), ...(this.may().requests ? [this.requests.watch(() => this.open && this.place === 'requests')] : []), ...(social ? [this.friends.watch(seen)] : [])];
    return () => stops.forEach((stop) => stop());
  };
}
