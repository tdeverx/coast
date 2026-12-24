// What is going on, all made up. What each kind can do follows Coast: a party is joined, left or declined, an invite is taken back, a request is approved, declined or cancelled, Backstage counts who is watching.
import type { Face, IconName, NoteAction, NoteContent } from '../../coastal';
import { from } from '../for-you/media';

const pictures = { ...import.meta.glob('../notes/faces/*.svg', { eager: true, query: '?url', import: 'default' }), ...import.meta.glob('../hub/faces/*.svg', { eager: true, query: '?url', import: 'default' }) } as Record<string, string>;
const face = (name: string): Face => ({ name, art: Object.entries(pictures).find(([path]) => path.endsWith(`/${name.toLowerCase()}.svg`))?.[1] });
const film = (id: string) => from(0).find((title) => title.id === id)!;
const and = (names: string[]) => (names.length < 3 ? names.join(' and ') : `${names[0]} and ${names.length - 1} others`);

type Party = { id: string; film: string; with: string[]; how: 'asked' | 'sent' | 'in' | 'joined'; before?: 'asked'; paused?: boolean };
type Ask = { id: string; film: string; who: string; said?: 'Approved' | 'Declined' };
type Mine = { film: string; state: 'Ready to watch' | 'Waiting for an answer' | 'On its way' };

/** How long an answer can be taken back. */
const undoable = 4000;
/** More than this and the rest waits behind one row. In Coast that will lead to the page of requests, here it shows them. */
const most = 3;

export class Going {
  parties = $state.raw<Party[]>([{ id: 'ferry', film: 'night-ferry', with: ['Joss', 'Devi'], how: 'asked' }]);
  asks = $state.raw<Ask[]>([
    { id: 'amber', film: 'amber-route', who: 'Rowan' }, { id: 'low', film: 'low-sun', who: 'June' },
    { id: 'winter', film: 'winterkeep', who: 'Sol' }, { id: 'parallax', film: 'parallax-motel', who: 'Pip' },
  ]);
  mine = $state.raw<Mine[]>([{ film: 'winterkeep', state: 'Ready to watch' }, { film: 'amber-route', state: 'Waiting for an answer' }]);
  watching = $state(3);
  down = $state(false);
  all = $state(false);
  #timers = new Map<string, ReturnType<typeof setTimeout>>();

  /** Everything for whoever is in use. The owner answers requests, and whoever looks after the server has the way Backstage. */
  notes(role: 'owner' | 'admin' | 'member', news: number, backstage: () => void): NoteContent[] {
    const parties = this.parties.map((party) => this.#party(party));
    return [...parties, ...(role === 'owner' ? this.#answers() : this.mine.map((one) => this.#own(one))), ...(role === 'member' ? [] : [this.#server(backstage, news)])];
  }

  #party(party: Party): NoteContent {
    const { id, how } = party, { name, wide } = film(party.film), [first] = party.with;
    const line = { asked: `${first} saved you a seat`, sent: `Waiting for ${and(party.with)}`, in: `With ${and(party.with)}`, joined: `${first} joined you` }[how];
    const inside = how === 'in' || how === 'joined';
    const actions: NoteAction[] = how === 'sent' ? [{ text: `Take back your invite to ${name}`, icon: 'close', run: () => this.#drop(party) }] : inside ? [{ text: 'Leave', run: () => this.#leave(party) }] : [{ text: 'Join', main: true, run: () => this.#join(party) }];
    // They are watching along with you, so you still have the controls.
    if (how === 'joined') actions.unshift({ text: party.paused ? 'Play' : 'Pause', icon: party.paused ? 'play' : 'pause', run: () => this.#swap({ ...party, paused: !party.paused }) });
    if (how === 'asked') actions.push({ text: `Decline ${first}’s invite`, icon: 'close', run: () => this.#drop(party) });
    return { id: `party-${id}`, title: name, line, art: wide, faces: (how === 'asked' ? [first] : party.with.slice(0, 2)).map(face), actions };
  }
  #swap(party: Party) { this.parties = this.parties.map((one) => (one.id === party.id ? party : one)); }
  /** One party at a time, so joining one leaves the other. */
  #join(party: Party) {
    for (const other of this.parties) if (other.id !== party.id && (other.how === 'in' || other.how === 'joined')) this.#leave(other);
    this.#swap({ ...party, how: 'in', before: 'asked' });
  }
  #leave(party: Party) { if (party.before) this.#swap({ ...party, how: party.before, before: undefined }); else this.#drop(party); }
  #drop(party: Party) { this.parties = this.parties.filter(({ id }) => id !== party.id); }

  #answers(): NoteContent[] {
    const shown = this.asks.slice(0, this.all ? undefined : most), rest = this.asks.length - shown.length;
    const notes = shown.map((ask): NoteContent => {
      const { name, wide } = film(ask.film);
      return { id: `ask-${ask.id}`, title: name, line: ask.said ?? `${ask.who} asked for it`, art: wide, faces: [face(ask.who)], actions: ask.said
        ? [{ text: 'Undo', run: () => this.#say(ask) }]
        : [{ text: `Approve ${name}`, icon: 'check' as IconName, main: true, run: () => this.#say(ask, 'Approved') }, { text: `Decline ${name}`, icon: 'close' as IconName, run: () => this.#say(ask, 'Declined') }] };
    });
    return rest ? [...notes, { id: 'asks', icon: 'ticket', title: 'Requests', line: `${rest} more waiting`, open: () => { this.all = true; } }] : notes;
  }
  #say(ask: Ask, said?: Ask['said']) {
    clearTimeout(this.#timers.get(ask.id));
    this.asks = this.asks.map((one) => (one.id === ask.id ? { ...one, said } : one));
    if (said) this.#timers.set(ask.id, setTimeout(() => { this.asks = this.asks.filter(({ id }) => id !== ask.id); }, undoable));
  }
  #own({ film: id, state }: Mine): NoteContent {
    const { name, wide } = film(id), done = () => { this.mine = this.mine.filter((one) => one.film !== id); };
    const action: NoteAction[] = state === 'Ready to watch' ? [{ text: `Play ${name}`, icon: 'play', run: done }] : state === 'Waiting for an answer' ? [{ text: `Cancel ${name}`, icon: 'close', run: done }] : [];
    return { id: `mine-${id}`, title: name, line: state, art: wide, actions: action };
  }
  #server(open: () => void, news: number): NoteContent {
    return this.down ? { id: 'server', icon: 'warning', tone: 'warning', title: 'Backstage', line: 'Jellyfin stopped answering', news, open }
      : { id: 'server', icon: 'server', title: 'Backstage', line: this.watching ? `${this.watching} watching now` : 'Nobody’s watching', news, open };
  }

  /** What is on between you and a friend, as the row that says so. */
  about = (name: string) => { const party = this.parties.find((one) => one.with.includes(name)); return party && this.#party(party); };
  /** The party you are in. */
  readonly inside = $derived(this.parties.find(({ how }) => how === 'in' || how === 'joined'));
  /** Straight in with a friend who is Open. The one that invited you to the same is that party too. */
  along = (film: string, name: string) => this.#arrive({ id: `along-${this.#next++}`, film, with: [name], how: 'in' });
  /** Asks a friend along: to the party you are in, or to a new one. Here they always come. */
  invite = (id: string, name: string) => {
    const here = this.inside?.film === id ? this.inside : undefined;
    if (here) return this.#swap({ ...here, with: [...here.with, name] });
    const party: Party = { id: `sent-${this.#next++}`, film: id, with: [name], how: 'sent' };
    this.#arrive(party);
    this.#timers.set(party.id, setTimeout(() => { if (this.parties.some((one) => one.id === party.id)) this.#arrive({ ...party, how: 'joined' }); }, undoable));
  };

  // For trying it.
  #next = 0;
  asked = () => this.#arrive({ id: `new-${this.#next++}`, film: 'hollow-tide', with: ['Wren', 'Theo'], how: 'asked' });
  /** You are Open, so nobody needs an invite to join what you are watching. */
  company = () => this.#arrive({ id: `new-${this.#next++}`, film: 'kestrel-station', with: ['Ana'], how: 'joined' });
  #arrive(party: Party) {
    if (party.how === 'joined' || party.how === 'in') for (const other of this.parties) if (other.how === 'in' || other.how === 'joined') this.#leave(other);
    this.parties = [party, ...this.parties.filter((one) => one.film !== party.film && one.id !== party.id)];
  }
  ask = () => { this.asks = [{ id: `new-${this.#next++}`, film: 'understory', who: 'Rowan' }, ...this.asks.filter((one) => one.film !== 'understory')]; };
}
