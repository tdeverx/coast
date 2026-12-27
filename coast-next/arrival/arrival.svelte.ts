// Everything the way in knows: who is coming in and how, what is asked now, and going into Coast. Every take shows this same one.
import type { Cell, Field, Person } from '../../coastal';
import type { ComponentProps } from 'svelte';
import { from } from '../for-you/media';
import type { Hub } from '../hub/sidebar.svelte';
import { people } from '../hub/people';
import { everyone, Picking } from '../switching/picking.svelte';

export const takes = [{ id: 'face', name: 'Face' }, { id: 'pill', name: 'Pill' }, { id: 'side', name: 'Side' }] as const;
export type Take = (typeof takes)[number]['id'];
export const ways = [
  { id: 'known', name: 'Sign in, been here before', first: 'how' },
  { id: 'fresh', name: 'Sign in, new device', first: 'door' },
  { id: 'invite', name: 'Invited by email', first: 'invite' },
  { id: 'old', name: 'Invite that is used up', first: 'old' },
  { id: 'claim', name: 'Pip gets an own account', first: 'invite' },
  { id: 'server', name: 'New server', first: 'you' },
] as const;
export type Way = (typeof ways)[number]['id'];
export type StepId = 'door' | 'how' | 'password' | 'code' | 'second' | 'recovery' | 'who' | 'invite' | 'old' | 'you' | 'safe' | 'choose' | 'picture' | 'titles' | 'library' | 'email' | 'ready';
type Key = 'username' | 'password' | 'again' | 'email' | 'recovery' | 'nickname' | 'tmdb' | 'address' | 'jellyname' | 'jellypass' | 'host' | 'hostname' | 'hostpass';
export type Entry = { key: Key; label: string; icon: ComponentProps<typeof Cell>['icon']; sample: string } & Pick<ComponentProps<typeof Field>, 'kind' | 'autocomplete' | 'note' | 'placeholder'>;

const username: Entry = { key: 'username', label: 'Username or email', icon: 'user', sample: 'morgan', autocomplete: 'username webauthn' as never };
const password: Entry = { key: 'password', label: 'Password', icon: 'key', kind: 'password', sample: 'Lighthouse!', autocomplete: 'current-password' };
const entries: Partial<Record<StepId, Entry[]>> = {
  door: [username], password: [password],
  recovery: [{ key: 'recovery', label: 'Recovery code', icon: 'ticket', sample: '7hq2-mvx9', autocomplete: 'off' }],
  you: [{ ...username, label: 'Username', autocomplete: 'username' }],
  choose: [{ ...password, autocomplete: 'new-password' }, { ...password, key: 'again', label: 'Once more', autocomplete: 'new-password' }],
  picture: [{ key: 'nickname', label: 'Nickname', icon: 'smile', sample: '', note: 'Optional', autocomplete: 'nickname' }],
  titles: [{ key: 'tmdb', label: 'TMDB key', icon: 'key', kind: 'password', sample: 'made-up-key', autocomplete: 'off' }],
  library: [{ key: 'address', label: 'Address', icon: 'globe', kind: 'url', sample: 'http://jellyfin.example', autocomplete: 'off' }, { key: 'jellyname', label: 'Username', icon: 'user', sample: 'morgan', autocomplete: 'off' }, { key: 'jellypass', label: 'Password', icon: 'key', kind: 'password', sample: 'made-up', autocomplete: 'off' }],
  email: [{ key: 'host', label: 'Mail server', icon: 'server', sample: 'smtp.example', autocomplete: 'off' }, { key: 'hostname', label: 'Username', icon: 'user', sample: 'coast', autocomplete: 'off' }, { key: 'hostpass', label: 'Password', icon: 'key', kind: 'password', sample: 'made-up', autocomplete: 'off' }],
};
const blank = (): Record<Key, string> => ({ username: '', password: '', again: '', email: '', recovery: '', nickname: '', tmdb: '', address: '', jellyname: '', jellypass: '', host: '', hostname: '', hostpass: '' });

const faces = import.meta.glob('../hub/faces/*.svg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const file = (id: string) => faces[`../hub/faces/${id}.svg`];
/** Pictures to start with: drawings, and some out of the titles there are. */
const pictures = [...['morgan', 'rowan', 'sol'].map(file), ...['paper-astronomers', 'saltglass', 'winterkeep', 'low-sun'].map((id) => from(0).find((title) => title.id === id)!.tall)].map((face, i) => ({ id: `picture-${i + 1}`, name: `Picture ${i + 1}`, face }));
const art = (id: string) => from(0).find((title) => title.id === id)!.wide;
/** Whoever is made up here takes the place of one of the made-up people, and gives it back. */
const before = people.map((person) => ({ ...person }));
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
/** How long a server takes to answer, here. */
const ANSWERS = 700;

export class Arrival {
  take = $state<Take>('face');
  way = $state<Way>('known');
  /** Counts up with every new start, so what is on the screen is made anew. */
  run = $state(0);
  /** Where someone has been, the step they are on last. */
  trail = $state.raw<StepId[]>(['how']);
  values = $state(blank());
  busy = $state(false);
  error = $state<string>();
  /** The next answer is wrong, and the server cannot send email: both to try what happens then. */
  fails = $state(false);
  mails = $state(true);
  /** Who is in the middle until Coast knows them. */
  front = $state('morgan');
  signed = $state(false);
  /** What someone watched before goes on coming in once they are in Coast. */
  brings = $state(false);
  resent = $state(false);
  /** The pictures of a new server are there. */
  lit = $state(false);
  done = $state<Partial<Record<StepId | 'trakt' | 'invited', boolean>>>({});
  /** Take Pill asks one line at a time. */
  ask = $state(0);
  picking: Picking;

  constructor(public hub: Hub) {
    this.picking = new Picking(hub, () => {});
    this.start('known');
  }

  readonly step = $derived(this.trail.at(-1)!);
  readonly entries = $derived(this.take === 'side' && this.step === 'door' ? [username, password] : entries[this.step] ?? []);
  readonly asked = $derived(this.take === 'pill' ? this.entries.slice(this.ask, this.ask + 1) : this.entries);
  /** June asked you in, or you asked Pip. */
  readonly #guest = $derived(this.way === 'claim' ? 'pip' : 'morgan');
  readonly name = $derived.by(() => {
    const typed = this.values.nickname.trim() || this.values.username.trim().split('@')[0];
    if (this.way === 'claim') return this.values.nickname.trim() || 'Pip';
    return typed && typed[0].toLocaleUpperCase() + typed.slice(1);
  });
  /** Who stands on the dial. Whoever comes in is always the first, so everyone else gathers round them. */
  readonly faces = $derived.by((): Person[] => {
    if (this.signed) return this.picking.all;
    const you: Person = { id: 'morgan', name: this.name || 'You', icon: this.name ? undefined : 'user' };
    if (this.way === 'known') return [{ ...before[0], lock: false }, { ...before[1], lock: false }, { id: 'new', name: 'Someone else', icon: 'plus' }];
    if (this.way === 'claim') return [before[2], before[0]];
    if (this.done.picture || this.step === 'picture') return [you, ...pictures];
    if (this.way === 'invite') return [you, { id: 'june', name: 'June', face: file('june') }];
    return [you];
  });
  /** Nobody else is in sight: this is about one person. */
  readonly alone = $derived(!['who', 'invite', 'picture'].includes(this.step) && !(this.way === 'known' && this.step === 'how'));
  readonly stranger = $derived(this.way === 'known' && this.front === 'new');
  readonly person = $derived(this.faces.find(({ id }) => id === (this.signed ? this.picking.front : this.front)) ?? this.faces[0]);

  readonly title = $derived.by((): string => {
    const { step } = this;
    if (step === 'who') return this.take === 'side' && !this.picking.asking ? 'Who’s watching?' : this.picking.person.name;
    if (step === 'how') return this.stranger ? 'Someone else' : this.way === 'known' ? this.person.name : 'Sign in';
    if (step === 'invite') return this.way === 'claim' ? 'This becomes yours' : 'June invited you';
    return { door: 'Sign in', password: this.way === 'known' ? this.person.name : 'Sign in', code: 'Check your email', second: 'One more step', recovery: 'Recovery code', old: 'This invite is used up', you: this.way === 'server' ? 'Set up Coast' : 'Who are you?', safe: 'How will you sign in?', choose: 'Choose a password', picture: 'Pick a picture', titles: 'Bring in the pictures', library: 'Your library', email: 'Let Coast send email', ready: this.way === 'server' ? 'Coast is ready' : 'You’re in' }[step];
  });
  readonly line = $derived.by((): string | undefined => {
    const { step } = this;
    if (step === 'who' && this.take === 'side') return this.picking.line;
    if (step === 'who') return this.picking.wrong ? 'Wrong PIN, try again' : this.picking.locked(this.picking.front) ? 'Enter PIN' : this.picking.person.line;
    if (this.error && (this.take === 'pill' || ['code', 'second'].includes(step))) return this.error;
    return { code: 'Type the code, or press the link in it', second: 'The code from your authenticator app', old: 'Ask June for a new one', titles: 'With a free key from TMDB', email: 'For codes and invites', invite: this.way === 'claim' ? 'Everything you watched comes along' : 'To watch together', you: this.way === 'server' ? 'You’ll run this server' : undefined }[step as string];
  });
  /** The picture behind everything. A new server has none, and shows the sky until it does. */
  readonly art = $derived.by((): string | undefined => {
    if (this.way === 'server' && !this.lit) return;
    if (this.signed) return this.picking.person.art;
    if (this.way === 'known') return everyone.find(({ id }) => id === this.front)?.art ?? art('understory');
    if (this.way === 'claim') return everyone[2].art;
    return this.way === 'invite' ? art(['invite', 'you'].includes(this.step) ? 'night-ferry' : 'winterkeep') : this.way === 'old' ? art('low-sun') : art(this.way === 'server' ? 'winterkeep' : 'kestrel-station');
  });
  /** Nothing is hooked up, so the lamp is out. It looks round while it asks TMDB, and the clouds come over when that does not work. */
  readonly weather = $derived(this.busy && this.step === 'titles' ? 'search' : this.error && this.step === 'titles' ? 'overcast' : 'dark');
  readonly first = $derived(this.trail.length === 1);
  /** Passkeys only work on an address with https, which a new server at home does not have yet. */
  readonly passkeys = $derived(this.way !== 'server');

  start(way: Way) {
    this.run++;
    before.forEach((person, i) => Object.assign(people[i], person));
    this.hub.close();
    Object.assign(this, { way, trail: [ways.find(({ id }) => id === way)!.first], values: blank(), busy: false, error: undefined, front: way === 'claim' ? 'pip' : 'morgan', signed: false, brings: false, resent: false, lit: false, done: way === 'invite' ? { library: true } : {}, ask: 0 });
    // Whoever comes in is somebody else until they are in, so the pill reads them anew.
    this.hub.me = way === 'known' || way === 'fresh' ? 'morgan' : 'sol';
    Object.assign(this.picking, { inside: false, open: true, there: true, asking: false, wrong: false, front: 'morgan' });
  }
  go = (to: StepId) => { this.trail = [...this.trail, to]; this.error = undefined; this.ask = 0; this.resent = false; };
  back = () => {
    if (this.busy) return;
    if (this.picking.asking) return this.picking.back();
    if (this.ask) { this.ask--; this.error = undefined; return; }
    if (this.first || this.step === 'who') return this.start(this.way);
    this.trail = this.trail.slice(0, -1); this.error = undefined;
  };
  look = (id: string) => {
    if (this.signed) return this.picking.look(id);
    if (this.alone || this.step === 'invite') return;
    this.front = id;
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
  /** What is empty is filled in here, so the whole way can be tried with one button. */
  send = async () => {
    if (this.busy) return;
    for (const { key, sample } of this.asked) this.values[key] ||= sample;
    if (this.take === 'pill' && this.ask < this.entries.length - 1) { this.ask++; return; }
    const { step } = this;
    if (step === 'door' && this.take !== 'side') return this.go('how');
    if (step === 'picture') return this.#next();
    if (step === 'choose' && this.values.password !== this.values.again) { this.error = 'The two are not the same'; return; }
    const wrong = { door: 'Check your username and password', password: 'Wrong password', recovery: 'That code doesn’t work', you: 'Someone has that name already', titles: 'TMDB didn’t take this key', library: 'Jellyfin didn’t answer', email: 'The mail server didn’t answer' }[step as string];
    if (!(await this.#answers(wrong ?? 'That didn’t work'))) return;
    if (step === 'password' || step === 'door') return this.go('second');
    if (step === 'recovery') return this.#in();
    if (step === 'you') return this.go(this.way === 'server' ? 'choose' : 'safe');
    if (step === 'choose') return this.#made();
    if (step === 'titles') { this.lit = true; return this.go('ready'); }
    this.done[step] = true; this.back();
  };
  /** Six digits. Any will do here, but six zeros are wrong. */
  code = async (digits: string) => {
    if (digits === '000000') this.fails = true;
    if (!(await this.#answers('That code is wrong, try again'))) return;
    if (this.trail.includes('safe')) this.#made(); else this.#in();
  };
  /** There is an account now. */
  #made() { this.go(this.way === 'server' ? 'titles' : this.way === 'claim' ? 'ready' : 'picture'); }
  #next() { this.done.picture = true; if (this.trail.includes('ready')) this.back(); else this.go('ready'); }
  /** Coast knows them. Morgan has a home, so who is watching comes next. Anyone else goes straight in. */
  #in() {
    const id = this.way === 'known' ? this.front : 'morgan';
    this.hub.me = id === 'new' ? 'morgan' : id;
    this.picking.front = this.hub.me; this.picking.inside = true;
    if (this.hub.me === 'rowan') return this.enter();
    this.signed = true;
    this.go('who');
  }
  /** Into Coast, as who they made of themselves. */
  land = () => {
    const at = people.findIndex(({ id }) => id === this.#guest), face = this.person.face;
    Object.assign(people[at], { name: this.name || people[at].name, line: this.way === 'server' ? 'Owner' : 'Member', ...(this.way !== 'claim' && { face }) });
    this.brings = !!this.done.library;
    this.hub.me = this.#guest; this.picking.front = this.#guest;
    this.enter();
  };
  enter = () => { this.picking.inside = true; this.picking.open = false; };
}
