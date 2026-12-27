// Everything the way in knows: who is coming in and how, what is asked now, and going into Coast. The sidebar shows it one page at a time, like Settings.
import type { Cell, Field, Person } from '../../coastal';
import type { ComponentProps } from 'svelte';
import { from } from '../for-you/media';
import { people } from '../hub/people';
import type { Hub } from '../hub/sidebar.svelte';
import { packs } from '../settings/pictures';
import { rules } from '../settings/security.svelte';
import { everyone, Picking } from '../switching/picking.svelte';

export const ways = [
  { id: 'known', name: 'Been here before', first: 'how' },
  { id: 'fresh', name: 'A new device', first: 'door' },
  { id: 'again', name: 'Still signed in', first: 'who' },
  { id: 'invite', name: 'Invited by email', first: 'invite' },
  { id: 'claim', name: 'Pip gets an own account', first: 'invite' },
  { id: 'old', name: 'Invite that is used up', first: 'old' },
  { id: 'server', name: 'New server', first: 'you' },
] as const;
export type Way = (typeof ways)[number]['id'];
export type StepId = 'how' | 'door' | 'password' | 'code' | 'second' | 'recovery' | 'who' | 'invite' | 'old' | 'you' | 'safe' | 'choose' | 'picture' | 'pack' | 'titles' | 'library' | 'email' | 'ready';
type Key = 'username' | 'password' | 'again' | 'recovery' | 'nickname' | 'tmdb' | 'address' | 'jellykey' | 'host' | 'hostname' | 'hostpass';
export type Entry = { key: Key; label: string; icon: ComponentProps<typeof Cell>['icon']; sample: string } & Pick<ComponentProps<typeof Field>, 'kind' | 'autocomplete' | 'note'>;

const username: Entry = { key: 'username', label: 'Username', icon: 'user', sample: 'morgan', autocomplete: 'username' };
const password: Entry = { key: 'password', label: 'Password', icon: 'key', kind: 'password', sample: 'Lighthouse!', autocomplete: 'current-password' };
const fresh: Entry[] = [{ ...password, autocomplete: 'new-password' }, { ...password, key: 'again', label: 'Again', icon: 'check', autocomplete: 'new-password' }];
const entries: Partial<Record<StepId, Entry[]>> = {
  door: [{ ...username, label: 'Username or email', autocomplete: 'username webauthn' as never }, password], password: [password],
  recovery: [{ key: 'recovery', label: 'Recovery code', icon: 'ticket', sample: '7HQ2-MVX9', autocomplete: 'off' }],
  you: [username, { key: 'nickname', label: 'Nickname', icon: 'smile', sample: '', note: 'Optional', autocomplete: 'nickname' }], choose: fresh,
  titles: [{ key: 'tmdb', label: 'API key', icon: 'key', kind: 'password', sample: 'made-up-key', autocomplete: 'off' }],
  library: [{ key: 'address', label: 'Address', icon: 'globe', kind: 'url', sample: 'http://jellyfin.example', autocomplete: 'off' }, { key: 'jellykey', label: 'API key', icon: 'key', kind: 'password', sample: 'made-up', autocomplete: 'off' }],
  email: [{ key: 'host', label: 'Mail server', icon: 'server', sample: 'smtp.example', autocomplete: 'off' }, { key: 'hostname', label: 'Username', icon: 'user', sample: 'coast', autocomplete: 'off' }, { key: 'hostpass', label: 'Password', icon: 'key', kind: 'password', sample: 'made-up', autocomplete: 'off' }],
};
const blank = (): Record<Key, string> => ({ username: '', password: '', again: '', recovery: '', nickname: '', tmdb: '', address: '', jellykey: '', host: '', hostname: '', hostpass: '' });
const art = (id: string) => from(0).find((title) => title.id === id)!.wide;
/** Whoever is made up here takes the place of one of the made-up people, and gives it back. */
const before = people.map((person) => ({ ...person }));
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
/** How long a server takes to answer, here. */
const ANSWERS = 700;

export class Arrival {
  way = $state<Way>('known');
  /** Counts up with every new start, so what is on the screen is made anew. */
  run = $state(0);
  /** Where someone has been, the step they are on last. */
  trail = $state.raw<StepId[]>(['how']);
  /** The first of those there is a way back to. What is done, like an account that is made, stays done. */
  #from = $state(0);
  values = $state(blank());
  busy = $state(false);
  error = $state<string>();
  /** The next answer is wrong, and the server cannot send email: both to try what happens then. */
  fails = $state(false);
  mails = $state(true);
  /** Who is looked at until Coast knows them. */
  front = $state('morgan');
  signed = $state(false);
  /** What is in the library goes on coming in once someone is in Coast. */
  brings = $state(false);
  resent = $state(false);
  /** The pictures of a new server are there. */
  lit = $state(false);
  pack = $state<string>();
  done = $state<Partial<Record<StepId | 'trakt' | 'word', boolean>>>({});
  picking: Picking;

  constructor(public hub: Hub) {
    this.picking = new Picking(hub, () => {});
    this.start('known');
  }

  readonly step = $derived(this.trail.at(-1)!);
  /** The whole screen asks who is watching: Coast knows the home already, or someone opened it from the sidebar. */
  readonly whole = $derived(this.way === 'again');
  /** A new server asks for all of it at once. */
  readonly asked = $derived(this.way === 'server' && this.step === 'you' ? [username, ...fresh] : entries[this.step] ?? []);
  /** Whose place a new one takes. */
  readonly guest = $derived(this.way === 'claim' ? 'pip' : 'morgan');
  readonly name = $derived.by(() => {
    if (this.way === 'claim') return 'Pip';
    const typed = this.values.username.trim().split('@')[0]!;
    return typed && typed[0]!.toLocaleUpperCase() + typed.slice(1);
  });
  /** Whoever signed in on this device before, and room for someone new. */
  readonly faces: Person[] = [{ ...before[0]!, lock: false }, { ...before[1]!, lock: false }, { id: 'new', name: 'Someone else', icon: 'plus' }];
  readonly stranger = $derived(this.way === 'known' && this.trail.includes('door'));
  readonly person = $derived(this.faces.find(({ id }) => id === this.front) ?? this.faces[0]!);
  /** An invite went to it, so it is theirs already. */
  readonly address = $derived(this.mails && (this.way === 'invite' || this.way === 'claim') ? `${this.guest}@coast.example` : undefined);

  readonly title = $derived(this.titleOf(this.step));
  titleOf = (step: StepId): string => ({
    how: 'Sign in', door: 'Sign in', password: 'Password', code: 'Check your email', second: 'Second step', recovery: 'Recovery code', who: 'Who’s watching?',
    invite: this.way === 'claim' ? 'This becomes yours' : 'June invited you', old: 'This invite is used up', you: this.way === 'server' ? 'Set up Coast' : 'Who are you?', safe: 'How will you sign in?', choose: 'Set a password',
    picture: 'Picture', pack: packs.find(({ id }) => id === this.pack)?.name ?? 'Picture', titles: 'Films and series', library: 'Jellyfin', email: 'Email', ready: this.way === 'server' ? 'Coast is ready' : 'You’re in',
  })[step];
  lineOf = (step: StepId): string | undefined => ({
    code: 'Type the code we sent, or open the link in it.', second: 'Type what your authenticator app shows.', recovery: 'One of those you kept. It works once.', old: 'Ask June for a new one.',
    invite: this.way === 'claim' ? 'Everything you watched comes along.' : 'To watch together.', you: this.way === 'server' ? 'You’ll run this server.' : undefined,
    titles: 'Coast gets its pictures from TMDB, with a free key.', library: 'What you own, ready to play.', email: 'For codes, invites and new devices.',
  } as Partial<Record<StepId, string>>)[step];
  /** The picture behind everything, dark on the side where the words stand. A new server has none, and shows the sky until it does. */
  readonly art = $derived.by((): string | undefined => {
    if (this.way === 'server' && !this.lit) return;
    if (this.signed) return this.picking.person.art;
    if (this.way === 'known') return this.stranger ? art('understory') : everyone.find(({ id }) => id === this.front)!.art;
    return art({ invite: 'winterkeep', claim: 'winterkeep', old: 'low-sun' }[this.way as string] ?? 'kestrel-station');
  });
  /** Nothing is hooked up, so the lamp is out. It looks round while it asks TMDB, and the clouds come over when that does not work. */
  readonly weather = $derived(this.busy && this.step === 'titles' ? 'search' : this.error && this.step === 'titles' ? 'overcast' : 'dark');
  readonly backs = $derived(this.trail.length - 1 > this.#from);
  /** Passkeys only work on an address with https, which a new server at home does not have yet. */
  readonly passkeys = $derived(this.way !== 'server');

  start(way: Way) {
    this.run++;
    before.forEach((person) => this.#be(person.id, person));
    this.hub.close();
    Object.assign(this, { way, trail: [ways.find(({ id }) => id === way)!.first], values: blank(), busy: false, error: undefined, front: way === 'claim' ? 'pip' : 'morgan', signed: way === 'again', brings: false, resent: false, lit: false, done: {} });
    this.#from = 0;
    // Someone new has no picture yet.
    if (way === 'invite' || way === 'server') this.#be('morgan', { face: undefined });
    // Whoever comes in is somebody else until they are in, so the pill reads them anew.
    this.hub.me = way === 'invite' || way === 'claim' || way === 'server' ? 'sol' : 'morgan';
    Object.assign(this.picking, { inside: false, open: true, there: true, asking: false, wrong: false, front: 'morgan' });
  }
  /** Someone else in the place of one of the made-up people, wherever they are shown. */
  #be(id: string, as: Partial<Person>) {
    const { mine, running } = this.hub, someone = running.people.one(id);
    Object.assign(people.find((one) => one.id === id)!, as);
    if (someone && 'face' in as) someone.face = as.face as never;
    mine.about[id] = { pin: before.find((one) => one.id === id)?.lock };
    mine.safe(id).begin('set');
  }
  look = (id: string) => { if (id !== 'new' && id !== this.front) { this.front = id; this.error = undefined; } };
  go = (to: StepId) => { this.trail = [...this.trail, to]; this.error = undefined; this.resent = false; };
  /** The same, and there is no way back from it. */
  #on(to: StepId) { this.go(to); this.#from = this.trail.length - 1; }
  back = () => {
    if (this.busy || !this.backs) return;
    this.trail = this.trail.slice(0, -1); this.error = undefined;
  };
  /** Asks the server. Says whether it said yes, and nothing when someone started over meanwhile. */
  async #answers(wrong: string) {
    const { run } = this;
    this.busy = true; this.error = undefined;
    await wait(ANSWERS);
    if (run !== this.run) return;
    this.busy = false;
    if (!this.fails) return true;
    this.fails = false; this.error = wrong;
  }
  passkey = async () => { if (await this.#answers('That passkey didn’t work')) { if (this.step === 'safe') this.#made(); else this.#in(); } };
  /** The address is known to be theirs, so a new account needs nothing more. */
  letter = () => { if (this.step === 'safe') this.#made(); else this.go('code'); };
  /** What is empty is filled in here, so the whole way can be tried with one button. */
  send = async () => {
    if (this.busy) return;
    for (const { key, sample } of this.asked) this.values[key] ||= sample;
    const { step } = this;
    if (this.asked.some(({ key }) => key === 'again')) {
      if (rules(this.values.password).some(({ met }) => !met)) { this.error = 'The password needs a bit more'; return; }
      if (this.values.password !== this.values.again) { this.error = 'The two are not the same'; return; }
    }
    const wrong = { door: 'Check your username and password', password: 'Wrong password', recovery: 'That code doesn’t work', you: 'Someone has that name already', titles: 'TMDB didn’t take this key', library: 'Jellyfin didn’t answer', email: 'The mail server didn’t answer' }[step as string];
    if (!(await this.#answers(wrong ?? 'That didn’t work'))) return;
    if (step === 'password' || step === 'door') return this.go('second');
    if (step === 'recovery') return this.#in();
    if (step === 'you' && this.way !== 'server') return this.go('safe');
    if (step === 'you' || step === 'choose') { this.done.word = true; return this.#made(); }
    if (step === 'titles') { this.lit = true; return this.#on('ready'); }
    this.done[step] = true; this.back();
  };
  /** Six digits. Any will do here, but six zeros are wrong. */
  code = async (digits: string) => {
    if (digits === '000000') this.fails = true;
    if (await this.#answers('That code is wrong, try again')) this.#in();
  };
  /** There is an account now. */
  #made() {
    if (this.way !== 'claim') this.hub.mine.write(this.guest, { name: this.name, username: this.values.username, nickname: this.values.nickname.trim() });
    this.#on(this.way === 'server' ? 'titles' : this.way === 'claim' ? 'ready' : 'picture');
  }
  /** They like their picture, or go without. */
  pictured = () => {
    if (this.step === 'pack') return this.back();
    this.done.picture = true;
    if (this.trail.includes('ready')) this.back(); else this.#on('ready');
  };
  /** Coast knows them. Morgan has a home, so who is watching comes next. Rowan has nobody else, and goes straight in. */
  #in() {
    const id = this.way === 'known' && !this.stranger ? this.front : 'morgan';
    this.hub.me = id;
    this.picking.front = id; this.picking.inside = true;
    if (id === 'rowan') return this.enter();
    this.signed = true;
    this.#on('who');
  }
  /** Into Coast, as who they made of themselves. */
  land = () => {
    if (this.way !== 'claim') Object.assign(people[0]!, { line: this.way === 'server' ? 'Owner' : 'Member' });
    // Security knows only what was set up here.
    const safe = this.hub.mine.safe(this.guest);
    safe.begin('fresh');
    if (this.done.word) safe.password = 'Since today';
    if (this.way === 'server' && !this.done.email) Object.assign(safe, { mail: false, byMail: false, email: '' });
    this.brings = this.way === 'server' && !!this.done.library;
    this.hub.me = this.guest; this.picking.front = this.guest;
    this.enter();
  };
  /** The same, and on to where the second step is set up. */
  secure = () => { this.land(); this.hub.into(['security']); };
  enter = () => { this.picking.inside = true; this.picking.open = false; };
  /** The full screen, from inside Coast. */
  widen = () => { this.trail = ['who']; this.way = 'again'; this.signed = true; void this.picking.show(true); };
}
