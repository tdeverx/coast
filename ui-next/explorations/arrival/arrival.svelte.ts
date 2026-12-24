// Everything the way in knows. One copy, shared by every take, so flipping a take keeps your place and what you typed.
import { getContext, setContext } from 'svelte';
import { safeParse } from 'valibot';
import { passwordRequirements, passwordSchema, usernameRequirements } from '#lib/auth/registration.js';
import type { FieldValidation } from '../../components/FieldItem.svelte';
import type { FieldTextFormat } from '../../components/internal/FieldControl.svelte';
import type { IconName } from '../../components/internal/Icon.svelte';
import { household, people, tall } from '../shared/data';

export type Way = 'new' | 'invite' | 'join' | 'back' | 'claim';
export type StepId = 'admin' | 'tmdb' | 'start' | 'invite' | 'account' | 'signin' | 'services' | 'profile' | 'history' | 'who';
export const ways: { id: Way; name: string; steps: StepId[] }[] = [
  { id: 'new', name: 'New server', steps: ['admin', 'tmdb', 'start'] },
  { id: 'invite', name: 'Invited', steps: ['invite', 'account', 'services', 'profile', 'history'] },
  { id: 'join', name: 'Sign up', steps: ['account', 'services', 'profile', 'history'] },
  { id: 'back', name: 'Sign in', steps: ['signin', 'who'] },
  { id: 'claim', name: 'Claim', steps: ['account', 'services'] }
];
export type TakeId = 'focus' | 'hub' | 'face';
export const takes: { id: TakeId; name: string; line: string }[] = [
  { id: 'focus', name: 'Focus', line: 'Closest to today. The picture gets clearer with every step, until it is the home page.' },
  { id: 'hub', name: 'Hub', line: 'You come in through the hub. When you’re done it folds away into the pill.' },
  { id: 'face', name: 'Face', line: 'It all happens to your picture. One question at a time.' }
];

type Key = 'username' | 'password' | 'confirm' | 'email' | 'key' | 'code' | 'name' | 'bio' | 'jellyName' | 'jellyPass';
export type Entry = { key: Key; label: string; icon: IconName; format?: FieldTextFormat; sample: string; optional?: boolean; complete?: string; long?: boolean };
const username: Entry = { key: 'username', label: 'Username', icon: 'user', sample: 'morgan', complete: 'username' };
const fresh: Entry[] = [username, { key: 'password', label: 'Password', icon: 'key', format: 'password', sample: 'Lighthouse!', complete: 'new-password' }, { key: 'confirm', label: 'Confirm password', icon: 'key', format: 'password', sample: 'Lighthouse!', complete: 'new-password' }];
const entries: Partial<Record<StepId, Entry[]>> = {
  admin: [...fresh, { key: 'email', label: 'Email', icon: 'atSign', format: 'email', sample: '', optional: true, complete: 'email' }],
  tmdb: [{ key: 'key', label: 'API key', icon: 'key', format: 'password', sample: 'tmdb-made-up-key', complete: 'off' }],
  invite: [{ key: 'code', label: 'Invite code', icon: 'ticket', sample: 'made-up-code-from-joss', complete: 'off' }],
  account: fresh,
  signin: [username, { key: 'password', label: 'Password', icon: 'key', format: 'password', sample: 'Lighthouse!', complete: 'current-password' }],
  profile: [{ key: 'name', label: 'Display name', icon: 'userCheck', sample: '', optional: true, complete: 'nickname' }, { key: 'bio', label: 'Bio', icon: 'list', sample: '', optional: true, long: true }]
};
export const jelly: Entry[] = [{ key: 'jellyName', label: 'Username', icon: 'user', sample: 'morgan', complete: 'off' }, { key: 'jellyPass', label: 'Password', icon: 'key', format: 'password', sample: 'made-up', complete: 'off' }];
const blank = (): Record<Key, string> => ({ username: '', password: '', confirm: '', email: '', key: '', code: '', name: '', bio: '', jellyName: '', jellyPass: '' });
const wait = (ms: number) => new Promise(done => setTimeout(done, ms));
export const nobody = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#20242f"/><g fill="none" stroke="#8b93a7" stroke-width="4.500" stroke-linecap="round"><circle cx="50" cy="40" r="13"/><path d="M27 76c2-14 11-20 23-20s21 6 23 20"/></g></svg>');
/** Until you have a picture, your letter stands in for it, and turns up as you type. */
export const letter = (name: string) => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#8f9dff"/><stop offset="1" stop-color="#4a46b8"/></linearGradient></defs><rect width="100" height="100" fill="url(#g)"/><text x="50" y="66" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-weight="800" font-size="46" fill="#fff">${name[0].toUpperCase().replace(/[^A-Z0-9]/, '')}</text></svg>`);
const first = { name: household[0].name, face: household[0].face };
/** Pictures to start with: your own from Jellyfin, then some out of the library. */
export const pictures = [{ id: 'own', src: first.face }, ...['saltglass', 'winterkeep', 'emberline', 'paper-astronomers', 'glasshouse-nine'].map(id => ({ id, src: tall(id) }))];
export const PIN = '1234';

export class Arrival {
  take = $state<TakeId>('focus');
  way = $state<Way>('new');
  at = $state(0);
  /** Which way the last change went, and how it moves. */
  direction: 1 | -1 = 1;
  how = $state<'push' | 'focus'>('focus');
  values = $state(blank());
  busy = $state(false);
  error = $state('');
  /** TMDB has answered, so there are pictures. */
  lit = $state(false);
  linked = $state(true);
  verified = $state(false);
  friend = $state(true);
  jellyfin = $state<'off' | 'open' | 'on'>('off');
  trakt = $state<'off' | 'pairing' | 'on'>('off');
  picture = $state('');
  done = $state({ jellyfin: 0, trakt: 0 });
  /** Who is under the pointer or on the dial, and who has been picked. */
  near = $state<string | null>(null);
  picked = $state<string | null>(null);
  pin = $state('');
  password = $state(false);
  /** Take three asks one thing at a time. */
  ask = $state(0);
  wrong = $state(false);
  sent = $state(false);
  managing = $state(false);
  landing = $state(false);
  who = 'morgan';
  #run = 0; #import: ReturnType<typeof setInterval> | undefined;

  get steps() { return ways.find(w => w.id === this.way)!.steps; }
  get step() { return this.steps[this.at]; }
  get single() { return this.take === 'face'; }
  get person() { return household.find(p => p.id === this.picked); }
  get entries() { return this.step === 'invite' && this.verified ? [] : entries[this.step] ?? []; }
  get asked() {
    const all = this.entries; if (this.single && all.length) return [all[Math.min(this.ask, all.length - 1)]];
    // The second password only turns up once the first one is good, as it does today.
    return all.filter(e => e.key !== 'confirm' || safeParse(passwordSchema, this.values.password).success);
  }
  get title() {
    if (this.step === 'who') return this.person?.name ?? 'Who’s watching?';
    if (this.step === 'invite') return this.verified ? 'Joss invited you' : 'Got an invite?';
    if (this.step === 'tmdb') return this.lit ? 'TMDB connected' : 'Connect TMDB';
    if (this.step === 'account') return this.way === 'claim' ? 'Make Pip’s profile yours' : 'Create your account';
    return { admin: 'Create an admin account', start: 'Coast is ready', signin: 'Sign in', services: 'Connect your services', profile: 'Your profile', history: 'Bringing it all in' }[this.step];
  }
  get line() {
    if (this.step === 'admin') return 'You’ll manage this server and invite members.';
    if (this.step === 'tmdb') return this.lit ? '' : 'Coast uses TMDB to identify films, shows and episodes.';
    if (this.step === 'account' && this.way === 'claim') return 'Everything Pip has watched comes too.';
    if (this.step === 'history') return 'You don’t have to wait.';
    return '';
  }
  get name() { return this.values.name.trim() || (this.way === 'claim' ? 'Pip' : this.values.username.trim().replace(/^./, c => c.toUpperCase())); }
  get face() { return this.person?.face ?? (this.way === 'claim' ? people.pip.face : this.picture || (this.jellyfin === 'on' && !(this.way === 'invite' && this.at < 2) ? first.face : this.name ? letter(this.name) : nobody)); }
  /** The picture behind everything. The last one is always the picture on your home page. */
  get art() {
    if (this.way === 'new' && !this.lit) return '';
    if (this.landing) return household.find(p => p.id === this.who)!.art;
    if (this.step === 'who') return household.find(p => p.id === (this.picked ?? this.near))?.art ?? 'saltglass';
    if (this.way === 'claim') return 'glasshouse-nine';
    if (this.way === 'invite' && this.at < 2) return this.verified ? 'night-ferry' : 'understory';
    return { signin: 'kestrel-station', account: 'amber-route', services: 'winterkeep' }[this.step as string] ?? 'saltglass';
  }
  /** 0 at the door, 1 when you are in. */
  get depth() { return this.landing ? 1 : this.step === 'who' ? (this.picked ? .85 : .7) : this.at / this.steps.length; }
  get imports() { return (['jellyfin', 'trakt'] as const).filter(k => this[k] === 'on'); }
  get total() { const all = this.imports; return all.length ? all.reduce((n, k) => n + this.done[k], 0) / all.length : 0; }
  get progress() {
    if (this.way === 'back' || ['invite', 'account'].includes(this.step)) return [];
    const names: Partial<Record<StepId, string>> = { admin: 'Admin', tmdb: 'Catalogue', start: 'Start', services: 'Services', profile: 'Profile', history: 'Imports' };
    return this.way === 'claim' ? [] : this.steps.filter(s => names[s]).map(s => ({ value: s, label: names[s]!, disabled: this.steps.indexOf(s) > this.at }));
  }
  get last() { return this.at === this.steps.length - 1; }

  check(e: Entry): FieldValidation | null {
    if (this.step === 'signin' || !['username', 'password', 'confirm'].includes(e.key)) return null;
    const v = this.values[e.key];
    if (e.key === 'confirm') { const same = v === this.values.password; return { state: !v ? 'info' : same ? 'valid' : 'invalid', message: v ? same ? 'Passwords match.' : 'Passwords must match.' : 'Re-enter your password.' }; }
    const rules = (e.key === 'username' ? usernameRequirements : passwordRequirements).map(r => ({ label: r.label, icon: r.icon as IconName, detail: r.detail, met: safeParse(r.schema, v).success }));
    const missed = rules.find(r => !r.met);
    return { state: !v ? 'info' : missed ? 'invalid' : 'valid', message: missed?.detail ?? 'Looks good.', requirements: rules };
  }
  set(key: Key, value: string) { this.values[key] = value; this.error = ''; }

  start(way: Way, linked = this.linked) {
    this.#run++; clearInterval(this.#import); Object.assign(household[0], first);
    Object.assign(this, { way, linked, at: 0, ask: 0, direction: 1, how: 'focus', values: blank(), busy: false, error: '', lit: false, verified: way === 'invite' && linked, friend: true, jellyfin: way === 'invite' ? 'on' : 'off', trakt: 'off', picture: '', done: { jellyfin: 0, trakt: 0 }, near: null, picked: null, pin: '', password: false, sent: false, managing: false, landing: false, who: way === 'claim' ? 'pip' : 'morgan' });
  }
  go(to: number, how?: 'push' | 'focus') {
    if (to < 0 || to >= this.steps.length) return;
    const from = this.step, next = this.steps[to];
    this.direction = to > this.at ? 1 : -1; this.how = how ?? (['invite', 'account', 'signin'].includes(from) || ['invite', 'account', 'who'].includes(next) ? 'focus' : 'push');
    this.at = to; this.ask = 0; this.error = ''; this.picked = null; this.near = null;
    if (next === 'history') this.#bring();
  }
  back() {
    if (this.busy) return;
    if (this.single && this.ask && this.entries.length) { this.ask--; this.error = ''; return; }
    this.go(this.at - 1);
  }
  /** Blank answers are typed in for you, so the whole way in can be tried with one button. */
  async #type(e: Entry, run: number) {
    if (this.values[e.key] || e.optional) return;
    for (let i = 1; i <= e.sample.length; i++) { if (run !== this.#run) return; this.values[e.key] = e.sample.slice(0, i); await wait(Math.min(34, 380 / e.sample.length)); }
    await wait(140);
  }
  async next() {
    if (this.busy) return; const run = this.#run; this.error = '';
    if (this.step === 'services' && this.way === 'join' && this.jellyfin !== 'on') { this.jellyfin = 'open'; await wait(380); await this.connect(); return; }
    if (this.entries.length) {
      this.busy = true;
      const now = this.single ? this.asked : this.entries; for (const e of now) await this.#type(e, run);
      if (run !== this.#run) return;
      this.busy = false;
      const bad = now.map(e => ({ e, c: this.check(e) })).find(x => x.c?.state === 'invalid'); if (bad) { this.error = bad.c!.message; return; }
      if (this.single && this.ask < this.entries.length - 1) { this.direction = 1; this.ask++; return; }
      if (this.step !== 'profile' && !(this.step === 'tmdb' && this.lit)) {
        this.busy = true; await wait(750); if (run !== this.#run) return; this.busy = false;
        if (this.wrong) { this.wrong = false; this.error = { signin: 'Check your username and password.', tmdb: 'TMDB didn’t accept this key.', invite: 'This invite has already been used.' }[this.step as string] ?? 'That username is taken.'; if (this.step === 'signin') this.values.password = ''; if (this.single) this.ask = this.step === 'signin' ? 1 : 0; return; }
      }
      if (this.step === 'invite') { this.verified = true; return; }
      if (this.step === 'tmdb' && !this.lit) { this.lit = true; return; }
    }
    if (this.last || this.steps[this.at + 1] === 'history' && !this.imports.length) this.land(); else this.go(this.at + 1);
  }
  async connect() {
    const run = this.#run; this.busy = true; for (const e of jelly) await this.#type(e, run); await wait(700); if (run !== this.#run) return; this.busy = false;
    if (this.wrong) { this.wrong = false; this.error = 'Jellyfin didn’t accept that password.'; this.values.jellyPass = ''; return; }
    this.jellyfin = 'on';
  }
  async pair() { if (this.trakt === 'on') { this.trakt = 'off'; return; } const run = this.#run; this.trakt = 'pairing'; await wait(1300); if (run === this.#run) this.trakt = 'on'; }
  #bring() {
    clearInterval(this.#import); this.done = { jellyfin: 0, trakt: 0 };
    this.#import = setInterval(() => { this.done.jellyfin = Math.min(1, this.done.jellyfin + .012 + Math.random() * .02); this.done.trakt = Math.min(1, this.done.trakt + .006 + Math.random() * .012); if (this.done.jellyfin === 1 && this.done.trakt === 1) clearInterval(this.#import); }, 140);
  }
  pick(id: string | null) {
    this.pin = ''; this.password = false; this.error = ''; this.picked = id; if (id) this.near = id;
    const p = household.find(x => x.id === id); if (p && !p.lock) { const run = this.#run; setTimeout(() => { if (run === this.#run && this.picked === id) this.enter(id!); }, 520); }
  }
  enter(id: string) { this.who = id; this.picked = id; this.land(); }
  enterPin(v: string) {
    this.pin = v.replace(/\D/g, '').slice(0, 4); this.error = '';
    if (this.pin.length < 4) return;
    const run = this.#run, ok = this.pin === PIN && !this.wrong;
    setTimeout(() => { if (run !== this.#run) return; if (ok) this.enter(this.picked!); else { this.wrong = false; this.pin = ''; this.error = 'Incorrect PIN. Try again.'; } }, 260);
  }
  land() {
    if (this.landing) return;
    if (this.who === 'morgan' && this.way !== 'back') Object.assign(household[0], { name: this.name || first.name, face: this.face });
    this.landing = true;
  }
}
const key = Symbol('arrival');
export const setArrival = (a: Arrival) => setContext(key, a);
export const useArrival = () => getContext<Arrival>(key);
