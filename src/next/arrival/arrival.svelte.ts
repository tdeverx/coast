// Everything the way in knows: who is coming in and how, what is asked now, and going into Coast. The sidebar shows it one page at a time, like Settings.
import { browserSupportsWebAuthn, browserSupportsWebAuthnAutofill, startAuthentication, startRegistration, WebAuthnAbortService } from '@simplewebauthn/browser';
import type { Person } from 'coastal';
import type { Scan } from '#lib/server/auth/scan.server.js';
import type { SecondStep } from '#lib/auth/sign-in.js';
import type { Arriving, Welcome } from '#lib/server/auth/arrival.server.js';
import { passwordRules } from '#lib/auth/passwords.js';
import { api, ApiError, message } from '#lib/ui/client.js';
import { codeOf, shut, type Options } from '../keys';
import { goInAs, Picking, readWho, type Went } from '../switching/picking.svelte';
import { atHome, blank, claimed, entries, inviteOf, mailServer, owner, servers, theirs, type StepId } from './entries';

type Entered = Went | { step: { token: string; ways: SecondStep[] } };
/** Whose home it is, and who they are in it. */
type Claim = { code: string; name: string; home: string; face?: string };
type Invite = { code: string; inviter: string | null; inviterAvatar: string | null; server: string | null; email: string | null };
const anyone = 'new';

export class Arrival {
  /** Where someone has been, the step they are on last. */
  trail = $state.raw<StepId[]>(['door']);
  /** The first of those there is a way back to. What is done, like an account that is made, stays done. */
  #from = $state(0);
  values = $state(blank());
  busy = $state(false);
  error = $state<string>();
  resent = $state(false);
  /** Whose face is looked at. */
  front = $state('');
  /** Whose pictures are looked through. */
  pack = $state<string>();
  /** The address is not one of ours, or the invite in it no longer works. */
  missing = $state(false);
  invite = $state.raw<Invite>();
  /** A profile in a home that becomes an account. */
  claim = $state.raw<Claim>();
  /** Where they go from there. */
  became = $state.raw<{ went: Went }>();
  /** The account someone is in, once they made it. */
  me = $state.raw<Arriving['me']>(null);
  welcome = $state.raw<Welcome>();
  /** What a new server has. */
  has = $state<{ library?: boolean; email?: boolean }>({});
  arts = $state.raw<string[]>([]);
  /** The whole screen asks who is watching. */
  whole = $state(false);
  /** The sidebar is on its way out, into Coast. */
  over = $state(false);
  ways = $state.raw<SecondStep[]>([]);
  by = $state<'app' | 'email'>('app');
  /** What the server calls the question that is open now. */
  #token = '';
  #link = '';
  /** The code of another device they want to let in, which goes along until they are. */
  #lets = '';
  /** What another device reads to let this one in. */
  scan = $state.raw<Scan>();
  /** How often they pressed Try again where the code should be. */
  scanned = $state(0);
  /** Someone is only coming in to open their own profile. */
  #straight = false;
  picking: Picking;

  constructor(readonly page: Arriving, private leads: {
    /** Into Coast. `who` is there when the whole screen asked. */
    land: (went: Went) => unknown;
    /** The address that goes with the step, for when the page is loaded again. */
    at: (path: string) => unknown;
  }) {
    this.me = page.me; this.arts = page.arts; this.front = page.faces[0]?.username ?? anyone;
    this.picking = new Picking({ in: (went) => this.#land(went), account: (username) => { this.#straight = true; this.#at(username); }, next: () => page.next });
    const { way } = page, link = location.hash.slice(1), hash = new URLSearchParams(link);
    this.#lets = hash.get('let') ?? '';
    // What is in the address is a key, so it does not stay there.
    if (location.hash) history.replaceState(history.state, '', location.pathname + location.search);
    if (way === 'who' && page.who) { this.picking.take(page.who); this.whole = this.picking.there = this.picking.open = true; }
    if (page.as !== null) { if (page.as) { this.#straight = true; this.#at(page.as); } }
    else if (hash.get('link')) { this.#link = hash.get('link')!; this.trail = ['link']; }
    else if (way === 'in' || way === 'who') this.trail = [page.faces.length ? 'how' : 'door'];
    else if (way === 'invite') { this.trail = ['invite']; const code = hash.get('invite') ?? hash.get('code'); if (code) void this.#invited(code, true); }
    else if (way === 'claim') { this.trail = ['claim']; this.#link = link; void this.claims(); }
    else if (way === 'made') { this.trail = ['ready']; void this.#welcome(); }
    else this.trail = [way === 'titles' ? 'titles' : way === 'waits' ? 'waits' : 'you'];
    if (page.said) this.error = page.said;
  }

  readonly step = $derived(this.trail.at(-1)!);
  readonly server = $derived.by(() => this.page.way === 'server' || this.page.way === 'titles');
  readonly asked = $derived(this.server && this.step === 'you' ? owner : this.claim ? claimed[this.step] ?? [] : this.step === 'library' ? (this.server ? servers : theirs) : entries[this.step] ?? []);
  readonly passkeys = $derived.by(() => !!this.page.passkeys && !this.server && browserSupportsWebAuthn());
  readonly mails = $derived.by(() => this.page.mail);
  /** Whoever signed in on this device before, and room for someone new. */
  readonly faces = $derived.by<Person[]>(() => [...this.page.faces.map(({ username, name, avatar }) => ({ id: username, name, face: avatar ?? undefined })), { id: anyone, name: 'Someone else', icon: 'plus' }]);
  readonly person = $derived(this.faces.find(({ id }) => id === this.front) ?? this.faces[0]!);
  readonly stranger = $derived(this.front === anyone);
  /** The picture someone wears, while they pick one. */
  readonly face = $derived(this.me?.face ?? this.claim?.face);
  readonly name = $derived(this.me?.name ?? this.claim?.name ?? (this.values.nickname.trim() || this.values.username.trim()));
  /** An invite went to it, so it is theirs already, and needs no password. */
  readonly address = $derived(this.mails ? this.invite?.email ?? undefined : undefined);

  titleOf = (step: StepId): string => ({
    how: 'Sign in', door: 'Sign in', address: 'Email me a code', password: 'Password', code: 'Check your email', second: 'Second step', recovery: 'Recovery code', link: 'Sign in', scan: 'Use another device',
    invite: this.invite ? (this.invite.inviter ? `${this.invite.inviter} invited you` : 'You’re invited') : 'Join Coast', you: this.server ? 'Set up Coast' : this.claim ? 'Your username' : 'Who are you?', safe: 'How will you sign in?', choose: 'Set a password',
    picture: 'Picture', pack: 'Picture', titles: 'Movies and shows', library: 'Jellyfin', email: 'Email', ready: this.server ? 'Coast is ready' : 'You’re in', claim: 'An account of your own', claimed: 'You’re in', bringing: this.welcome?.brings ? 'Bringing in your library' : 'Getting Coast ready', waits: 'Almost there',
  })[step];
  readonly title = $derived(this.titleOf(this.step));
  lineOf = (step: StepId): string | undefined => ({
    address: 'If you gave Coast your email, a code goes there.', code: 'Type the code we sent, or open the link in it.', second: this.by === 'email' ? 'Type the code we sent to your email.' : 'Type what your authenticator app shows.',
    recovery: 'One of those you kept. It works once.', link: 'The link from your email works once.', scan: 'Scan this with a phone that’s signed in. Or type the code on a device that is, in Settings, Security, Devices.',
    invite: this.invite ? `To watch together${this.invite.server ? `, on ${this.invite.server}` : ''}.` : 'Someone who’s in can invite you.', you: this.server ? 'You’ll run this server.' : this.claim ? 'You sign in with it from now on.' : undefined,
    choose: this.claim ? `Without a PIN, everyone in ${this.claim.home}’s home can open your account.` : undefined,
    claim: this.claim && `You stay in ${this.claim.home}’s home, and everything you watched, rated and listed comes along.`,
    claimed: 'Your history, ratings, lists and friends are all here.',
    titles: 'Coast gets its pictures from TMDB, with a free key.', library: this.server ? 'What you own, ready to play.' : 'With your own account there.', email: 'For codes, invites and new devices.',
    bringing: this.welcome?.brings ? 'This can take a few minutes.' : 'This won’t take long.', waits: 'Whoever runs this server still has to finish setting it up.',
  } as Partial<Record<StepId, string>>)[step];
  /** The picture behind everything. A new server has none, and shows the sky until it does. */
  readonly art = $derived.by(() => {
    if (this.whole) return this.picking.art;
    const at = this.faces.findIndex(({ id }) => id === this.front);
    return this.arts.length ? this.arts[Math.max(0, this.trail[0] === 'how' ? at : 0) % this.arts.length] : undefined;
  });
  /** The lamp is out while nothing is connected. It looks round while it asks TMDB, and the clouds come over when that does not work. */
  readonly weather = $derived<'search' | 'overcast' | 'dark'>(this.step === 'titles' && this.busy ? 'search' : this.step === 'titles' && this.error ? 'overcast' : 'dark');
  /** Making an account starts from signing in, so its first step leads back there. */
  readonly #begins = $derived.by(() => this.page.way === 'register' && this.trail.length === 1);
  readonly backs = $derived(this.#begins || this.trail.length - 1 > this.#from);

  look = (id: string) => { if (id === this.front || this.busy) return; this.front = id; this.error = undefined; };
  go = (to: StepId) => { this.trail = [...this.trail, to]; this.error = undefined; this.resent = false; };
  /** The same, and there is no way back from it. */
  #on(to: StepId) { this.go(to); this.#from = this.trail.length - 1; }
  back = () => { if (this.busy || !this.backs) return; if (this.#begins) return location.assign('/login'); this.trail = this.trail.slice(0, -1); this.error = undefined; };
  /** From the start again, with what went wrong. */
  #over(error: string) { this.trail = this.trail.slice(0, 1); this.values.password = ''; this.error = error; }
  /** Someone new in the sidebar, from the screen that asks who is watching. */
  other = () => { this.#straight = false; this.front = anyone; this.trail = [this.page.faces.length ? 'how' : 'door']; this.values = blank(); this.error = undefined; this.whole = false; };
  /** The sidebar asks this one for their password. */
  #at(username: string) {
    const known = this.page.faces.some((face) => face.username === username);
    this.whole = false; this.error = undefined; this.values = { ...blank(), username };
    if (known) this.front = username;
    this.trail = known ? ['how', 'password'] : ['door'];
  }

  /** One thing at a time. What went wrong is said where it was asked. */
  async #does(run: () => Promise<unknown>, wrong?: string) {
    if (this.busy) return;
    this.busy = true; this.error = undefined;
    try { await run(); }
    catch (cause) {
      if (shut(cause)) return;
      const text = message(cause), code = codeOf(cause);
      // The question ran out, or was answered wrong too often. Only a new one helps.
      if (code === 'challenge_over') this.#over(text);
      else if (code === 'username_taken') { this.trail = this.trail.slice(0, this.trail.indexOf('you') + 1); this.error = text; }
      else this.error = cause instanceof ApiError || !wrong ? text : wrong;
    } finally { this.busy = false; }
  }
  readonly #next = () => ({ next: this.page.next });

  // Signing in.

  async #entered(answer: Entered) {
    this.values.password = '';
    if ('step' in answer) {
      this.#token = answer.step.token; this.ways = answer.step.ways; this.by = this.ways.includes('app') ? 'app' : 'email';
      if (this.by === 'email') await api('sign-in/step/send', { token: this.#token });
      return this.go('second');
    }
    if (answer.to === '/onboarding') return this.#made('ready');
    if (!answer.choosing) return this.#land(answer);
    // Coast knows the home now, and asks who is watching.
    const who = await readWho(), me = who.people.find(({ id }) => id === who.me);
    this.picking.take(who);
    // They came to open their own, and just showed that they may.
    if (this.#straight && me && !me.lock && !me.account) return this.#land(await goInAs(me.id, undefined, this.page.next));
    this.whole = this.picking.there = this.picking.open = true;
  }
  #land(went: Went) { this.over = true; if (this.#lets) went = { ...went, to: `/settings/account#let=${encodeURIComponent(this.#lets)}` }; return this.leads.land(went); }
  passkey = () => this.#does(async () => {
    if (this.step === 'safe') return this.#join('passkey');
    const { token, options } = await api<Options<typeof startAuthentication>>('sign-in/passkey', {});
    await this.#entered(await api<Entered>('sign-in/passkey/answer', { token, response: await startAuthentication({ optionsJSON: options }), ...this.#next() }));
  }, 'That passkey didn’t work');
  /** The browser offers a passkey in the name field by itself. Nothing is said when it does not. */
  offers = () => {
    let gone = false;
    void (async () => {
      if (!this.passkeys || !await browserSupportsWebAuthnAutofill() || gone) return;
      const { token, options } = await api<Options<typeof startAuthentication>>('sign-in/passkey', {});
      if (gone) return;
      const response = await startAuthentication({ optionsJSON: options, useBrowserAutofill: true });
      if (!gone) await this.#does(async () => this.#entered(await api<Entered>('sign-in/passkey/answer', { token, response, ...this.#next() })), 'That passkey didn’t work');
    })().catch(() => {});
    return () => { gone = true; WebAuthnAbortService.cancelCeremony(); };
  };
  /** Shows a code and waits until someone let this device in. One that ran out is followed by the next, for as long as the page is looked at. */
  scans = () => {
    let gone = false, timer: ReturnType<typeof setTimeout> | undefined;
    // by hand: soon enough to feel like it follows the press on the phone
    const next = () => { if (!gone) timer = setTimeout(() => void look(), 2000); };
    const look = async () => {
      if (document.hidden || this.busy) return next();
      try {
        if (!this.scan) { const made = await api<Scan>('sign-in/scan', {}); if (gone) return; this.scan = made; this.error = undefined; return next(); }
        const answer = await api<Entered | { waits: true }>('sign-in/scan/wait', { token: this.scan.token, ...this.#next() });
        // Coast let this browser in, so it goes on also when they pressed Back meanwhile.
        if (!('waits' in answer)) { gone = true; this.scan = undefined; return void await this.#does(() => this.#entered(answer)); }
      } catch (cause) {
        if (gone) return;
        // Without internet for a moment the code is still good. Only one that ran out makes room for the next.
        if (codeOf(cause) === 'challenge_over') this.scan = undefined;
        else if (!this.scan) { this.error = message(cause); return; }
      }
      next();
    };
    this.error = undefined;
    void look();
    return () => { gone = true; clearTimeout(timer); this.scan = undefined; };
  };
  /** They sign in at Discord and come back. */
  discord = () => this.#does(async () => { location.assign((await api<{ url: string }>('sign-in/discord', this.#next())).url); });
  letter = () => {
    const { step } = this;
    if (step === 'safe') return this.#does(() => this.#join('email'));
    const to = step === 'how' ? this.person.id : step === 'address' ? this.values.to.trim() : this.values.username.trim();
    if (!to) return this.go('address');
    return this.#does(async () => { this.values.to = to; await this.#letter(); this.go('code'); });
  };
  #letter = async () => { this.#token = (await api<{ token: string }>('sign-in/email', { to: this.values.to })).token; };
  again = () => this.#does(async () => {
    if (this.step === 'second') await api('sign-in/step/send', { token: this.#token }); else await this.#letter();
    this.resent = true;
  });
  /** Another way to take the second step. */
  instead = (way: SecondStep) => {
    if (way === 'recovery') return this.go('recovery');
    return this.#does(async () => { if (way === 'email') await api('sign-in/step/send', { token: this.#token }); this.by = way; this.resent = false; });
  };
  /** Six digits. */
  code = (digits: string) => this.#does(async () => this.#entered(this.step === 'code'
    ? await api<Entered>('sign-in/email/code', { token: this.#token, code: digits, ...this.#next() })
    : await api<Entered>('sign-in/step', { token: this.#token, way: this.by, code: digits, ...this.#next() })));
  linked = () => this.#does(async () => this.#entered(await api<Entered>('sign-in/email/link', { link: this.#link, ...this.#next() })));

  // Joining.

  /** `sent` when it came with the address: then there is nothing to type again, and the page is not there. */
  #invited = (code: string, sent = false) => this.#does(async () => {
    try { this.invite = await api<Invite>('sign-in/invite', { code }); }
    catch (cause) {
      if (sent && cause instanceof ApiError && cause.status === 400) { this.missing = true; return; }
      if (sent) this.values.invite = code;
      throw cause;
    }
  });
  async #join(way: 'password' | 'passkey' | 'email') {
    const username = this.values.username.trim(), displayName = this.values.nickname.trim() || username, code = this.invite?.code ?? '';
    const who = { username, displayName, code, addInviter: this.invite?.inviter ? 'on' : undefined };
    let more: Record<string, unknown> = {};
    if (way === 'password') more = { password: this.values.password, passwordConfirmation: this.values.again };
    if (way === 'passkey') { const { token, options } = await api<Options<typeof startRegistration>>('sign-in/join/passkey', { code, username, displayName }); more = { passkey: { token, response: await startRegistration({ optionsJSON: options }) } }; }
    await api<Entered>('sign-in/join', { ...who, ...more });
    this.me = { username, name: displayName, face: undefined };
    await this.#made('picture');
  }
  /** Looks who the link in the address is for. */
  claims = () => this.#does(async () => {
    const code = this.#link;
    try { this.claim = { code, ...await api<Omit<Claim, 'code'>>('sign-in/claim/look', { code }) }; }
    catch (cause) { if (cause instanceof ApiError && [400, 404].includes(cause.status)) this.missing = true; else throw cause; }
  });
  #claimed = async () => {
    const { code, name, face } = this.claim!, { username, password, again, pin } = this.values;
    this.became = await api<NonNullable<typeof this.became>>('sign-in/claim', { code, username: username.trim(), password, passwordConfirmation: again, pin });
    this.me = { username: username.trim(), name, face }; this.values = blank();
    this.#on('claimed'); this.leads.at(this.became.went.to);
  };
  /** There is an account now. The address says so, for whoever loads the page again. */
  async #made(to: StepId) { this.values.password = this.values.again = ''; await this.#welcome(); if (this.me) this.me = { ...this.me, face: this.welcome?.face }; this.#on(to); this.leads.at('/onboarding'); }
  #welcome = async () => { this.welcome = await api<Welcome>('sign-in/welcome', undefined, 'GET'); };
  wear = async (face: string) => { const { face: now } = await api<{ face: string | null }>('sign-in/welcome/picture', { face }); this.me = { ...this.me!, face: now ?? undefined }; };
  /** They like their picture, or keep the one they came with. */
  pictured = () => { if (this.step === 'pack' || this.trail.includes('ready')) return this.back(); this.#on('ready'); };
  trakt = (instanceId: string) => this.#does(async () => { location.assign((await api<{ url: string }>('sign-in/welcome/trakt', { instanceId })).url); });
  retry = (kind: string) => this.#does(async () => { this.welcome = await api<Welcome>('sign-in/welcome/again', { kind }); });
  /** The Jellyfin account this one signs in to, when there is more than one server. */
  at = $state<string>();
  readonly place = $derived(this.welcome?.jellyfin.services.find(({ id }) => id === this.at) ?? this.welcome?.jellyfin.services[0]);
  /** Coast still makes them an account in Jellyfin, unless they connected their own. */
  readonly makes = $derived(!!this.welcome?.jellyfin.makes && this.welcome.jellyfin.makes.state !== 'complete');
  readonly may = $derived(this.server || !!this.welcome && (this.welcome.enough || this.makes));

  // Into Coast.

  open = () => this.#does(async () => {
    if (this.became) return this.#land(this.became.went);
    if (this.server) return this.#land(await api<Went>('sign-in/setup/open', {}));
    if (this.makes) this.welcome = await api<Welcome>('sign-in/welcome/make', {});
    await this.#begin();
  });
  async #begin() {
    const now = await api<Welcome | Went>('sign-in/welcome/open', {});
    if ('to' in now) return this.#land(now);
    this.welcome = now;
    if (this.step !== 'bringing') this.#on('bringing');
  }
  /** Looks every two seconds how far it is, and goes in once all of it is there. */
  watch = () => {
    let asks = false;
    const timer = setInterval(async () => {
      if (asks || document.hidden || this.busy) return;
      asks = true;
      try { await this.#welcome(); if (this.welcome?.complete) { clearInterval(timer); await this.#begin(); } } catch { /* The next look may work. */ } finally { asks = false; }
    }, 2000);
    return () => clearInterval(timer);
  };
  out = async () => { await fetch('/logout', { method: 'POST' }).catch(() => {}); location.assign('/login'); };

  /** The button under what was filled in. */
  send = () => {
    const { step, values } = this;
    if (this.asked.some(({ key }) => key === 'again')) {
      const missing = passwordRules(values.password).find(({ met }) => !met);
      if (missing) { this.error = `The password needs ${missing.label.toLowerCase()}`; return; }
      if (values.password !== values.again) { this.error = 'The two are not the same'; return; }
      if (values.pin && !/^\d{4}$/.test(values.pin)) { this.error = 'A PIN is four digits'; return; }
    }
    if (step === 'address') return this.letter();
    if (step === 'invite') { const code = inviteOf(values.invite); if (!code) { this.error = 'That’s not an invite'; return; } return this.#invited(code); }
    if (step === 'you' && !this.server) return this.go(this.claim ? 'choose' : this.passkeys || this.address ? 'safe' : 'choose');
    return this.#does(async () => {
      if (step === 'door' || step === 'password') return this.#entered(await api<Entered>('sign-in/password', { username: step === 'door' ? values.username.trim() : this.person.id, password: values.password, ...this.#next() }));
      if (step === 'recovery') return this.#entered(await api<Entered>('sign-in/step', { token: this.#token, way: 'recovery', code: values.recovery, ...this.#next() }));
      if (step === 'choose' && this.claim) return this.#claimed();
      if (step === 'choose') return this.#join('password');
      if (step === 'you') {
        const username = values.username.trim();
        const { face } = await api<{ face?: string }>('sign-in/setup/account', { username, displayName: username, password: values.password, passwordConfirmation: values.again });
        this.me = { username, name: username, face }; values.password = values.again = '';
        return this.#on('titles');
      }
      if (step === 'titles') { this.arts = (await api<{ arts: string[] }>('sign-in/setup/tmdb', { key: values.tmdb.trim() })).arts; values.tmdb = ''; return this.#on('ready'); }
      if (step === 'library' && this.server) { await api('providers', { provider: 'jellyfin', name: 'Jellyfin', baseUrl: values.address.trim(), apiKey: values.jellykey.trim(), lanUrl: '', subtitleAuthority: 'viewer', allowPrivateNetwork: atHome(values.address) }); this.has.library = true; }
      else if (step === 'library') this.welcome = await api<Welcome>('sign-in/welcome/jellyfin', { instanceId: this.place?.id, username: values.theirs.trim(), password: values.theirpass });
      if (step === 'email') { await api('admin/mail', { ...mailServer(values.host), from: values.from.trim(), to: values.from.trim(), username: values.hostname.trim(), password: values.hostpass || undefined }); this.has.email = true; }
      values.jellykey = values.theirpass = values.hostpass = '';
      this.trail = this.trail.slice(0, -1);
    });
  };
}
