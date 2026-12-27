// How someone gets into Coast, where they are signed in, and what is asked before that changes. All made up, and kept for as long as the page is open.
import { safeParse } from 'valibot';
import type { IconName, NoteContent } from '../../coastal';
import { passwordRequirements } from '../../src/lib/auth/registration';

export type Passkey = { id: string; name: string; added: string; used: string };
export type Device = {
  id: string; name: string; icon: IconName;
  /** When it was last here, and roughly where. */
  seen: string; near: string;
  since: string; by: string;
  /** Until when it stays signed in. Without it, its time is over and it has to sign in again. */
  until?: string;
  /** The one this is. */
  here?: boolean;
  /** Not like the others, so someone should look at it. */
  odd?: boolean;
};
/** How it all stands, to try it in: everything set up, someone who only ever used the emailed link, or a server that cannot send email. */
export const cases = { set: 'Everything set up', fresh: 'Just joined by email', silent: 'Server without email' } as const;
export type Case = keyof typeof cases;

const devices = (): Device[] => [
  { id: 'here', name: 'Safari on Mac', icon: 'laptop', seen: 'Now', near: 'London', since: '3 November', by: 'Passkey', until: '26 January', here: true },
  { id: 'phone', name: 'Safari on iPhone', icon: 'phone', seen: '20 minutes ago', near: 'London', since: '12 October', by: 'Passkey', until: '26 January' },
  { id: 'tv', name: 'Living room TV', icon: 'tv', seen: 'Yesterday, 22:41', near: 'London', since: '2 August', by: 'Emailed code', until: '25 January' },
  { id: 'work', name: 'Firefox on Windows', icon: 'laptop', seen: '18 November', near: 'Reading', since: '9 September', by: 'Password' },
];
const odd: Device = { id: 'odd', name: 'Chrome on Windows', icon: 'laptop', seen: 'Today, 02:14', near: 'Lisbon', since: 'Today, 02:13', by: 'Password', until: '26 January', odd: true };
const letters = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', most = 10;
const piece = (long: number) => Array.from({ length: long }, () => letters[Math.floor(Math.random() * letters.length)]).join('');
let next = 1;
/** For how long nobody is asked again. */
const minutes = 10;

export class Security {
  /** Whether the server can send email at all. */
  mail = $state(true);
  email = $state('morgan@coast.example');
  /** Someone opened the link in it, or typed its code. */
  confirmed = $state(true);
  /** When the password was last changed. Without one there is none. */
  password = $state<string | undefined>('Since March');
  /** Signs in with a code or a link by email, without a password. */
  byMail = $state(true);
  passkeys = $state<Passkey[]>([]);
  app = $state(true);
  mailStep = $state(false);
  /** How many recovery codes are left. */
  codes = $state(0);
  devices = $state<Device[]>([]);
  /** Someone else was in, so the password has to change. Security asks for a new one. */
  stolen = $state(false);
  #sure = 0;
  /** What waits until it is certain who this is. */
  asks = $state.raw<() => void>();
  readonly reaches = $derived(this.mail && this.confirmed && !!this.email);
  readonly twice = $derived(!!this.password && (this.app || (this.mailStep && this.reaches)));
  /** How many ways in there are. The last one stays. */
  readonly ways = $derived(Number(!!this.password) + Number(this.byMail && this.reaches) + Number(this.passkeys.length > 0));
  readonly active = $derived(this.devices.filter(({ until }) => until));
  readonly over = $derived(this.devices.filter(({ until }) => !until));
  readonly strange = $derived(this.devices.filter(({ odd }) => odd));

  constructor(how: Case = 'set') { this.begin(how); }
  begin(how: Case) {
    const set = how !== 'fresh';
    this.mail = how !== 'silent'; this.confirmed = this.mail; this.byMail = this.mail;
    this.password = set ? 'Since March' : undefined;
    this.passkeys = set ? [{ id: 'mac', name: 'MacBook', added: '3 November', used: 'Today' }, { id: 'phone', name: 'iPhone', added: '12 October', used: '20 minutes ago' }] : [];
    this.app = set; this.mailStep = false; this.codes = set ? 8 : 0;
    this.devices = set ? devices() : [{ ...devices()[0]!, since: 'Today', by: 'Emailed link' }];
    this.asks = undefined; this.#sure = 0; this.stolen = false;
  }
  /** Before anything big: asks who this is, unless that was only just answered. */
  prove = (run: () => void) => { if (Date.now() < this.#sure) run(); else this.asks = run; };
  proved = () => { const run = this.asks; this.#sure = Date.now() + minutes * 60_000; this.asks = undefined; run?.(); };
  /** Someone signs in from somewhere new. */
  stray = () => { if (!this.devices.some(({ id }) => id === odd.id)) this.devices.push({ ...odd }); };
  known = (id: string) => { const one = this.devices.find((one) => one.id === id); if (one) one.odd = false; };
  out = (id: string) => { this.devices = this.devices.filter((one) => one.id !== id); };
  alone = () => { this.devices = this.devices.filter(({ here }) => here); };
  forget = (id: string) => { this.passkeys = this.passkeys.filter((one) => one.id !== id); };
  keep = (name: string) => this.passkeys.push({ id: `passkey-${next++}`, name, added: 'Today', used: 'Not yet' });
  /** New recovery codes. The ones before stop working, and these are only handed back here. */
  fresh = () => { this.codes = most; return Array.from({ length: most }, () => `${piece(4)}-${piece(4)}`); };
  /** Without a second step there is nothing to recover from. */
  settle = () => { if (!this.twice) this.codes = 0; };
  /** The same words in the hub, in Security and on the page of all devices. */
  notes = (onlook: () => void, onno: () => void = () => {}): NoteContent[] => this.strange.map(({ id, name, near, seen }) => ({ id: `sign-in-${id}`, title: `New sign-in near ${near}`, line: `${name}, ${seen.toLowerCase()}`, icon: 'warning', tone: 'warning', open: onlook,
    actions: [{ text: 'That was me', icon: 'check', tone: 'success', run: () => this.known(id) }, { text: 'Not me', icon: 'close', tone: 'danger', run: () => { this.out(id); this.stolen = !!this.password; onno(); } }] }));
}
/** What someone typed out of an email or an app. Any six digits do here, except six zeros, to see a wrong one. */
export const checks = async (digits: string) => { await new Promise((done) => setTimeout(done, 600)); return digits !== '000000'; };
/** What a password has to be, each met or not: the rules Coast has today, in the words of the real app. */
const names = ['8 letters or more', 'A capital letter', 'A small letter', 'A sign, like ! or ?'];
export const rules = (word: string) => passwordRequirements.map(({ schema }, i) => ({ label: names[i]!, met: safeParse(schema, word).success }));
