// What the hub is on, and what it knows. The side, the strip and the pill read the same one.
import { getContext, setContext, type Snippet } from 'svelte';
import type { NoteContent } from 'coastal';
import type { Beside } from 'coastal/studio';
import { api } from '#lib/ui/client.js';
import type { Editing } from '../profile/edit.svelte';
import { Friends } from './friends.svelte';
import { Going } from './going.svelte';
import { Clubs } from '../clubs/all.svelte';
import { Planning } from '../planning/planning.svelte';
import { Reports } from '../reports/reports.svelte';
import { Requests } from '../requests/requests.svelte';
import { mineSaid } from '../reports/words';
import type { History } from '../notes/history.svelte';
import type { SessionUser } from '#lib/server/auth/index.js';
import type { Yours } from '../settings/yours.svelte';
import type { Themes } from '../settings/themes.svelte';
import { trailOf } from '../settings/backstage/parts';
import { runningOf } from '../settings/backstage/running.svelte';

import type { Someone } from '../makers/leads.svelte';
import type { Kind } from '../card/badges';
import type { Talk } from '../together/model';

export type HubPlace = 'settings' | 'activity' | 'friends' | 'party' | 'person' | 'backstage' | 'requests' | 'reports' | 'planning' | 'list' | 'talk' | 'top' | 'taste' | 'club' | 'mix';
/** What whoever looks may see and do. */
export type May = { social: boolean; /** Has friends in the hub. A profile without an account can have those of its home, and nothing else of `social`. */ friends: boolean; parties: boolean; /** Parties for later, with friends who are asked first. */ planning: boolean; requests: boolean; /** Plays movies and shows, so they can have a mix of their own. */ mix?: boolean; /** Say that something is wrong with a title. */ reports: boolean; /** Gets to see what others reported, by what the owner left open. */ looks: boolean; admin: boolean; /** An admin who came in with a PIN. They see the way Backstage, and say who they are before it opens. */ locked?: boolean };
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
  /** The strip is there at all, so a page can stand beside it while the hub is closed. */
  strips = $state(false);
  /** The pill takes the whole width for a moment. */
  over = $state(false);
  /** What the page has for the top corner, like how to look at it. */
  corner = $state.raw<Snippet>();
  /** What goes with that, on a line of its own where there is no room beside it. */
  below = $state.raw<Snippet>();
  /** The page is a canvas that goes on under the hub, so nothing is blurred or dark behind that. */
  canvas = $state(false);
  #beside = $state.raw<Beside>();
  /** Where the hub was before that, to go back to. */
  #was = $state.raw<{ open: boolean; place?: HubPlace; at: string[] }>();
  /** Shows a kind of card in place of the page while it is set up. Its options stand here. */
  makes?: (kind: Kind) => void;
  /** Shows how subtitles look, on what plays or on an example, while that is set up here. */
  says?: () => void;
  /** What the account keeps, and what was changed here since. */
  #kept = $state.raw<Kept>({});
  #last: Promise<unknown> = Promise.resolve();
  /** It could not be kept the last time. */
  failed = $state(false);
  readonly may: () => May;
  readonly told: () => History | undefined;
  friends: Friends;
  editing = $state.raw<Editing>();
  topic = $state.raw<Talk>();
  /** The conversation another one was opened from, which is where back leads. */
  #before?: Talk;
  talk = (topic: Talk, from?: Talk) => {
    if (!this.may().social && topic.view !== 'outside') return;
    this.#before = from;
    this.topic = topic;
    this.who = false;
    this.open = true;
    this.at = [];
    this.place = 'talk';
  };
  going: Going;
  requests: Requests;
  reports: Reports;
  planning: Planning;
  clubs: Clubs;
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
    this.reports = new Reports(may);
    this.planning = new Planning(may, me, (...at) => this.plan(...at), (id) => { if (this.place === 'planning' && this.at[0] === `party:${id}`) this.home(); });
    this.clubs = new Clubs(() => may().social, () => this.planning, (at) => this.club(at), (id) => { if (this.place === 'club' && this.at[0]?.endsWith(id) || this.place === 'talk' && this.topic && 'club' in this.topic && this.topic.club.id === id) this.close(); });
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

  /** Asks who they are, and goes on once that is certain. */
  proves?: (run: () => void) => void;
  /** Everything into Backstage goes by here. The server holds it closed too. */
  #behind = (run: () => void) => { if (this.may().locked) this.proves?.(() => this.#behind(run)); else run(); };

  /** What came since Activity was last seen. */
  get news() { return this.told()?.news.activity ?? 0; }
  /** What always stands first, and the rest of what is going on. */
  get pinned() { const told = this.told(); return this.going.pinned(Math.max(told?.news.backstage ?? 0, this.waits), told?.needs); }
  /** How many requests and reports wait for whoever looks after the server. */
  get waits() { const { admin, looks } = this.may(); return (admin ? this.going.total : 0) + (looks ? this.reports.total : 0); }
  /** What is still to be done of the rest. */
  get rows() { return [...this.going.home, ...this.#reported()]; }
  /** Your own, only while there is something to do about them. */
  #reported(): NoteContent[] {
    const { reports } = this, said = mineSaid(reports.mine ?? []);
    return this.may().reports && said ? [{ id: 'reported', icon: 'flag', title: 'Your reports', line: said, open: () => this.report('list') }] : [];
  }
  /** Whose page is open. */
  readonly friend = $derived(this.place === 'friends' ? this.at[0] : undefined);
  /** Whose activity is in sight, yours or the server's. */
  readonly feed = $derived(this.place === 'activity' ? 'activity' : this.place === 'backstage' && this.at.at(-1) === 'activity' ? 'backstage' : undefined);
  /** Backstage waits under a page about requests or reports that was opened from it, and how far into it that was. */
  #served = $state(false);
  #trail: string[] = [];

  /** Brings the settings at the foot of the hub's own rows into sight. There while those rows are what it has: then the settings need no page. */
  inline = $state.raw<() => void>();
  /** Whether the settings are right there, and not behind what is beside the page. */
  readonly #near = $derived(!!this.inline && !this.#beside);
  /** Back from this deep in the settings leads out of them. */
  #least = $state(0);
  /** What waits under a page that is deeper. A page of the settings that leads straight back to the hub's own rows has those under it, and not the settings. */
  readonly under = $derived((this.place === 'requests' || this.place === 'reports') && this.#served ? 'backstage' : this.place === 'settings' && this.at.length && (this.#near || this.#least) ? undefined : this.place);
  #settle() { this.home(); this.open = true; this.who = false; this.inline?.(); }

  /** Whatever is on the page puts its options here, and the hub opens with them. Another `id` takes their place, and without any the hub is again as it was before. Activity and Settings still come over it. */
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
  /** From what is beside the page back to where the hub was. */
  readonly return = $derived(this.#beside && !this.place && this.#was?.open ? () => { const it = this.#beside; this.beside = undefined; it?.gone?.(); } : undefined);

  flip = () => { if (this.place === 'party') this.at = this.at.slice(0, 1); this.open = !this.open; if (!this.open) this.#shut(); };
  /** The pill beside the strip: in a party it brings that first, and pressed again the whole hub. Over a film there is no strip, so there it is the hub at once. */
  press = () => { const { inside } = this.going; if (this.strips && inside && !this.open && this.place !== 'party') this.party(inside.id); else this.flip(); };
  close = () => { this.open = false; this.#shut(); };
  #shut() { this.who = false; this.home(); const it = this.#beside; this.#beside = undefined; it?.gone?.(); }
  go = (to: HubPlace) => { if (to === 'backstage' && this.may().locked) return this.#behind(() => this.go(to)); if (to === 'settings' && this.#near) return this.#settle(); this.#least = 0; this.place = this.place === to ? undefined : to; this.at = []; this.who = false; if (this.place === 'activity' || this.place === 'backstage') void this.told()?.refresh(); };
  /** The same page beside the strip, while the hub stays closed. Pressed again it goes. */
  peek = (to: HubPlace, at: string[] = []) => { const same = this.place === to && this.at[0] === at[0]; this.#through = false; this.place = same ? undefined : to; this.at = same ? [] : at; };
  /** Backstage beside the strip, read again. */
  serve = () => this.#behind(() => { this.peek('backstage'); if (this.place === 'backstage') void this.told()?.refresh(); });
  /** What Coast told them, in the open hub. What it told whoever runs it stands beside the strip, next to its own pill, while that is there. */
  hear = (side: 'activity' | 'backstage') => { if (side === 'backstage' && this.may().locked) return this.#behind(() => this.hear(side)); if (side === 'backstage' && this.strip && !this.open) { if (this.place !== side || this.at[0] !== 'activity') { this.peek(side, ['activity']); void this.told()?.refresh(); } return; } this.open = true; this.who = false; this.place = side; this.at = side === 'backstage' ? ['activity'] : []; };
  /** A page of Backstage, by its address there. Back leads through the part it stands in. */
  see = (address: string) => this.#behind(() => { this.open = true; this.who = false; this.place = 'backstage'; this.at = trailOf(address, runningOf(this).about); void this.told()?.refresh(); });
  /** A page of the settings, by where it is in them. */
  set = (at: string[]) => {
    if (at[0] === 'requests' && this.may().requests) return this.ask('list');
    if (!at.length && this.#near) return this.#settle();
    this.#least = 0; this.open = true; this.who = false; this.place = 'settings'; this.at = at;
  };
  /** One of those pages by itself: back leads to where someone was, and not through the pages it stands in. */
  way = (...at: string[]) => { this.set(at); this.#least = at.length; };
  /** Back to its own rows. */
  home = () => { this.place = undefined; this.at = []; this.#served = false; };
  /** The page of a friend, or without an id the one with everyone. */
  meet = (id?: string) => { this.#through = this.open && this.place === 'friends' && (this.#through || !this.at.length); this.open = true; this.who = false; this.place = 'friends'; this.at = id ? [id] : []; };
  /** Someone from a cast, for as long as the page is there. What is known of them already stands at the top at once. */
  someone = $state.raw<Someone>();
  person = (someone: Someone) => { this.#through = false; this.someone = someone; this.open = true; this.who = false; this.place = 'person'; this.at = [String(someone.id)]; };
  /** The page of a party, in the hub, or beside the strip while that is closed. Without a strip, like on a phone or over a film, the hub opens for it. */
  party = (id: string) => { if (!this.strips) this.open = true; this.who = false; this.place = 'party'; this.at = [id]; };
  /** Beside the strip a party you are in starts with who is there. This is for the rest. */
  more = () => { this.at = [this.at[0]!, 'more']; };
  /** A page about requests, with those before it that back leads to. */
  ask = (...at: string[]) => this.#over('requests', at);
  /** A page about what is wrong with a title, the same way. */
  report = (...at: string[]) => this.#over('reports', at);
  #over(place: HubPlace, at: string[]) { if (this.place === 'backstage') this.#trail = this.at; this.#served = this.under === 'backstage'; this.open = true; this.who = false; this.place = place; this.at = at; }
  /** Why a title fits them, or what they want less of. `id`: of the title, so another one is another page. */
  weigh = (...at: string[]) => { this.open = true; this.who = false; this.place = 'taste'; this.at = at; };
  /** A party for later: the questions it asks, or the page of one everyone is asked to. */
  plan = (...at: string[]) => { this.open = true; this.who = false; this.place = 'planning'; this.at = at; };
  /** A page of a club: a new one, who is in it and what it is on, or something to suggest. */
  club = (at: string) => { const inside = this.open && this.place === 'club' && this.at[0] !== at && !this.at.includes(at); this.at = inside ? [...this.at, at] : [at]; this.open = true; this.who = false; this.place = 'club'; };
  /** Their own mix, or from there what can go in it. */
  mix = (...at: string[]) => { this.open = true; this.who = false; this.place = 'mix'; this.at = at; };
  /** The list that is being made or changed. */
  list = () => { this.open = true; this.who = false; this.place = 'list'; this.at = []; };
  /** One step out: what is open in its page, the page, then the hub. */
  out = () => { if (this.place === 'talk' && this.#before) this.talk(this.#before); else if (this.place === 'settings' && this.at.length && (this.at.length === this.#least || (this.at.length === 1 && this.#near))) this.home(); else if (this.at.length > (this.place === 'party' || this.place === 'person' || this.place === 'requests' || this.place === 'reports' || this.place === 'planning' || this.place === 'taste' || this.place === 'club' ? 1 : 0) && (this.place !== 'friends' || this.#through)) this.at = this.at.slice(0, -1); else if (this.under === 'backstage' && this.place !== 'backstage') { this.home(); this.place = 'backstage'; this.at = this.#trail; } else if (this.place) this.home(); else if (this.#beside?.further) this.#beside.further.back(); else if (this.return) this.return(); else this.close(); };
  /** Reads what is going on for as long as the hub or its strip can be seen. `strip` says whether that is there. Gives back how to stop. */
  #looked = 0;
  /** The side opens: what it shows is read again, unless it just was. Closed, nothing reads it but another page, so it can be half a minute and more behind. */
  fresh(within = 5000) {
    if (Date.now() - this.#looked < within) return;
    this.#looked = Date.now();
    void this.going.read(); void this.planning.read(); void this.reports.read(); void this.reports.readWaits();
    if (this.may().friends) void this.friends.read();
  }
  watch = (strip: () => boolean) => {
    this.#looked = Date.now();
    const seen = () => this.open || strip(), { friends } = this.may();
    const stops = [this.going.watch(seen, () => this.open), this.planning.watch(seen, () => this.open && this.place === 'planning'), ...(this.may().requests ? [this.requests.watch(() => this.open && this.place === 'requests')] : []), ...(this.may().reports ? [this.reports.watch(seen, () => (this.open && this.place === 'reports' ? this.at.at(-1) : undefined))] : []), ...(friends ? [this.friends.watch(seen)] : [])];
    return () => stops.forEach((stop) => stop());
  };
}

const key = Symbol('hub');
/** So a page can put its options in the hub. */
export const provideHub = (hub: Hub) => setContext(key, hub);
export const useHub = () => getContext<Hub>(key);
