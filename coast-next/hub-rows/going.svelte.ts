// What is going on, all made up. What each kind can do follows Coast: a party is joined, left or declined, an invite is taken back, a request is approved, declined or cancelled, Backstage counts who is watching.
import type { Face, NoteAction, NoteContent } from '../../coastal';
import { from } from '../for-you/media';
import type { Running } from '../settings/running.svelte';
import { capped, requests, unwatched } from '../settings/server/waits';

const pictures = { ...import.meta.glob('../notes/faces/*.svg', { eager: true, query: '?url', import: 'default' }), ...import.meta.glob('../hub/faces/*.svg', { eager: true, query: '?url', import: 'default' }) } as Record<string, string>;
const face = (name: string): Face => ({ name, art: Object.entries(pictures).find(([path]) => path.endsWith(`/${name.toLowerCase()}.svg`))?.[1] });
const film = (id: string) => from(0).find((title) => title.id === id)!;
const and = (names: string[]) => (names.length < 3 ? names.join(' and ') : `${names[0]} and ${names.length - 1} others`);

type Party = { id: string; film: string; with: string[]; how: 'asked' | 'sent' | 'planned' | 'in' | 'joined'; when?: string; before?: 'asked'; paused?: boolean };
type Mine = { film: string; state: 'Ready to watch' | 'Waiting for an answer' | 'On its way' };

/** You are in it. */
const on = ({ how }: Party) => how === 'in' || how === 'joined';

/** How long a friend takes to come. */
const arrives = 4000;

export class Going {
  parties = $state.raw<Party[]>([{ id: 'ferry', film: 'night-ferry', with: ['Joss', 'Devi'], how: 'asked' }, { id: 'later', film: 'paper-astronomers', with: ['Wren', 'Theo'], how: 'planned', when: 'Tomorrow at 20:00', before: 'asked' }]);
  mine = $state.raw<Mine[]>([{ film: 'winterkeep', state: 'Ready to watch' }, { film: 'amber-route', state: 'Waiting for an answer' }]);
  watching = $state(3);
  /** All requests are in sight. In Coast the row for the rest will lead to the page of requests, here it shows them. */
  all = $state(false);

  /** `onin` hears which film you are in a party for, so that an invite to it elsewhere is answered too. */
  constructor(readonly running: Running, private onin: (film: string) => void = () => {}) {}

  /** What always stands first: the party you are in, any you are asked to, and the way Backstage for whoever looks after the server. */
  pinned(role: 'owner' | 'admin' | 'member', news: number, backstage: () => void): NoteContent[] {
    return [...this.parties.map((party) => this.#party(party)), ...(role === 'member' ? [] : [this.#server(backstage, news)])];
  }
  /** The owner answers requests, everyone else sees what became of their own, what Coast asks about them, and the way to the rest. */
  notes(role: 'owner' | 'admin' | 'member', mine: () => void): NoteContent[] {
    return role === 'owner' ? capped(requests(this.running), this.all, { icon: 'ticket', title: 'Requests', open: () => { this.all = true; } }) : [...unwatched(this.running), ...this.mine.map((one) => this.#own(one)), { id: 'requests', icon: 'ticket', title: 'Your requests', line: this.running.held.length ? `${this.running.held.length} waiting` : 'Nothing waits', open: mine }];
  }

  #party(party: Party): NoteContent {
    const { id, how } = party, { name, wide } = film(party.film), [first] = party.with;
    const line = { asked: party.when ? `${party.when}, with ${first}` : `${first} saved you a seat`, sent: `Waiting for ${and(party.with)}`, planned: party.when, in: `With ${and(party.with)}`, joined: `${first} joined you` }[how];
    const inside = on(party) || how === 'planned';
    const actions: NoteAction[] = how === 'sent' ? [{ text: `Take back your invite to ${name}`, icon: 'close', tone: 'danger', run: () => this.#drop(party) }] : inside ? [{ text: 'Leave', tone: 'danger', run: () => this.#leave(party) }] : [{ text: 'Join', tone: 'success', run: () => this.#join(party) }];
    // They are watching along with you, so you still have the controls.
    if (how === 'joined') actions.unshift({ text: party.paused ? 'Play' : 'Pause', icon: party.paused ? 'play' : 'pause', run: () => this.#swap({ ...party, paused: !party.paused }) });
    if (how === 'asked') actions.push({ text: `Decline ${first}’s invite`, icon: 'close', tone: 'danger', run: () => this.#drop(party) });
    return { id: `party-${id}`, title: name, line, art: wide, faces: (how === 'asked' ? [first] : party.with.slice(0, 2)).map(face), big: inside, actions };
  }
  #swap(party: Party) { this.parties = this.parties.map((one) => (one.id === party.id ? party : one)); }
  /** One for later only takes the yes. */
  #join(party: Party) { if (party.when) this.#swap({ ...party, how: 'planned', before: 'asked' }); else this.#arrive({ ...party, how: 'in', before: 'asked' }); }
  /** Says yes to an invite, wherever it was answered. */
  accept = (film: string, names: string[]) => { if (this.inside?.film !== film) this.#join(this.parties.find((one) => one.film === film) ?? { id: `new-${this.#next++}`, film, with: names, how: 'asked' }); };
  #leave(party: Party) { if (party.before) this.#swap({ ...party, how: party.before, before: undefined }); else this.#drop(party); }
  #drop(party: Party) { this.parties = this.parties.filter(({ id }) => id !== party.id); }

  #own({ film: id, state }: Mine): NoteContent {
    const { name, wide } = film(id), done = () => { this.mine = this.mine.filter((one) => one.film !== id); };
    const action: NoteAction[] = state === 'Ready to watch' ? [{ text: `Play ${name}`, icon: 'play', tone: 'success', run: done }] : state === 'Waiting for an answer' ? [{ text: `Cancel ${name}`, icon: 'close', tone: 'danger', run: done }] : [];
    return { id: `mine-${id}`, title: name, line: state, art: wide, actions: action };
  }
  #server(open: () => void, news: number): NoteContent {
    return this.running.down ? { id: 'server', icon: 'warning', tone: 'warning', title: 'Backstage', line: 'Jellyfin stopped answering', news, open }
      : { id: 'server', icon: 'server', title: 'Backstage', line: this.watching ? `${this.watching} watching now` : 'Nobody’s watching', news, open };
  }

  /** What is on between you and a friend, as the row that says so. */
  about = (name: string) => { const party = this.parties.find((one) => one.with.includes(name)); return party && this.#party(party); };
  /** The party you are in. */
  readonly inside = $derived(this.parties.find(on));
  /** Who is in it with you. */
  readonly friends = $derived((this.inside?.with ?? []).map(face));
  /** The same as it is said, for as long as it lasts. */
  readonly party = $derived(this.inside && this.#party(this.inside));
  /** Straight in with a friend who is Open. The one that invited you to the same is that party too. */
  along = (film: string, name: string) => this.#arrive({ id: `along-${this.#next++}`, film, with: [name], how: 'in' });
  /** Asks a friend along: to the party you are in, or to a new one. Here they always come. */
  invite = (id: string, name: string) => {
    const here = this.inside?.film === id ? this.inside : undefined;
    if (here) return this.#swap({ ...here, with: [...here.with, name] });
    const party: Party = { id: `sent-${this.#next++}`, film: id, with: [name], how: 'sent' };
    this.#arrive(party);
    setTimeout(() => { if (this.parties.some((one) => one.id === party.id)) this.#arrive({ ...party, how: 'joined' }); }, arrives);
  };

  // For trying it.
  #next = 0;
  asked = () => this.#arrive({ id: `new-${this.#next++}`, film: 'hollow-tide', with: ['Wren', 'Theo'], how: 'asked' });
  /** You are Open, so nobody needs an invite to join what you are watching. */
  company = () => this.#arrive({ id: `new-${this.#next++}`, film: 'kestrel-station', with: ['Ana'], how: 'joined' });
  /** One party at a time, so being in one leaves the other. It stands before any invite, so one from further down goes from there and comes in at the top. */
  #arrive(party: Party) {
    const others = () => this.parties.filter((one) => one.film !== party.film && one.id !== party.id);
    if (!on(party)) { this.parties = [...others().filter(on), party, ...others().filter((one) => !on(one))]; return; }
    for (const other of this.parties) if (on(other)) this.#leave(other);
    const first = this.parties.findIndex(({ id }) => id === party.id) < 1;
    this.parties = [first ? party : { ...party, id: `in-${this.#next++}` }, ...others()];
    this.onin(party.film);
  }
  ask = () => { const { running } = this; running.pending = [{ id: `new-${this.#next++}`, title: film('understory'), who: 'rowan' }, ...running.pending.filter(({ title }) => title.id !== 'understory')]; };
}
