// A shared link from the moment someone opens it until it closes: what it gives away, who comes, and what they thought. The page asks again every two seconds, as the classic one does.
import { openPartyLine, withMessage } from '#lib/playback/synced/line.js';
import type { PartyMessage } from '#lib/playback/synced/model.js';
import { alignPlayback, stopPlayback } from '#lib/playback/client.svelte.js';
import { attachReading, closeReading, reader } from '#lib/reading/client.svelte.js';
import type { ReadingSessionView } from '#lib/reading/model.js';
import type { SharedGuest } from '#lib/sharing/guests.server.js';
import { ApiError, message, setPlaybackApi } from '#lib/ui/client.js';
import type { Face } from 'coastal';
import { asker } from '../ask.svelte';
import { told } from '../notes/told';
import type { Place } from '../player/talk.svelte';
import { pictures } from '../settings/yours/pictures';
import { crowdOf, troubleOf, whenOf, type Card, type Cast, type Shared, type Trouble } from './shown';

/** What the page was opened with. */
export type Asked = { token?: string; /** Their own link, for whoever sent it. */ id?: string; /** Someone who has Coast. */ me?: { art?: string } };
const AGAIN = 2000;

/** What the server said went wrong, beside its words. */
const codeOf = (cause: unknown) => (cause instanceof ApiError ? cause.details as string | undefined : undefined);
async function ask<T>(path: string, body: unknown, signal?: AbortSignal, method = body === undefined ? 'GET' : 'POST'): Promise<T> {
  const response = await fetch(`/api/share/${path}`, { signal, method, headers: body === undefined ? {} : { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  const answer = await response.json().catch(() => undefined) as (T & { error?: string; code?: string }) | undefined;
  if (!response.ok || !answer || typeof answer !== 'object') throw new ApiError(answer?.error ?? 'Coast did not answer. Try again in a moment.', answer?.error ? response.status : 502, answer?.code);
  return answer;
}

export class SharedLink {
  card = $state.raw<Card>();
  shared = $state.raw<Shared>();
  cast = $state.raw<Cast>([]);
  trouble = $state<Trouble>();
  /** What was pressed is on its way. */
  busy = $state(false);
  /** The side is open. */
  open = $state(false);
  /** They are picking a picture, in the place of what else is there. */
  picking = $state(false);
  name = $state('');
  /** Nobody is without a picture, so one is picked for them until they pick their own. */
  art = $state<string>();
  /** What has to be said first, or did not work. */
  wrong = $state<string>();
  /** It was watched or read to its end, and the screen that asks about it is there. */
  asks = $state(false);
  done = $state(false);
  stars = $state(0);
  felt = $state<string>();
  words = $state('');
  /** On the server's clock. */
  now = $state(Date.now());

  readonly ready = $derived(!!this.card && !!this.shared && !this.trouble);
  readonly guest = $derived<SharedGuest | undefined>(this.shared && 'guest' in this.shared ? this.shared.guest as SharedGuest : undefined);
  readonly sender = $derived<Face | undefined>(this.guest?.sender && { name: this.guest.sender.name, art: this.guest.sender.picture });
  readonly you = $derived<Face>({ name: this.name.trim() || 'You', art: this.art });
  readonly host = $derived(!!this.shared?.host);
  readonly party = $derived(this.guest?.party);
  readonly people = $derived(this.party ? crowdOf(this.party.people, this.you) : []);
  readonly coming = $derived(!!this.party?.people.some((one) => one.you && one.coming));
  readonly when = $derived(this.party?.startsAt ? whenOf(this.party.startsAt, new Date(this.now)) : undefined);
  /** Seconds until it starts. */
  readonly left = $derived(this.party?.startsAt ? Math.max(0, Math.ceil((Date.parse(this.party.startsAt) - this.now) / 1000)) : 0);
  /** Whoever has the controls has started it. */
  readonly runs = $derived(!!this.shared && (!this.shared.paused || this.shared.positionSeconds > 0));
  /** Everyone who said they would come has the page open. */
  readonly here = $derived(!!this.party && this.party.people.length > 1 && this.party.people.every(({ here, coming }) => here && coming));
  /** There is something to press play for. */
  readonly starts = $derived(!this.party || this.host || this.runs || this.left <= 0 || (this.here && this.coming));
  /** In the party, so there is someone to talk to. */
  readonly inside = $derived(!!this.party && !this.trouble && (this.host || this.coming));
  readonly #room = $derived(this.inside ? this.shared?.id : undefined);
  /** Whom the host looks at. */
  meeting = $state<string>();
  readonly met = $derived(this.host ? this.people.find(({ id, you }) => id === this.meeting && !you) : undefined);
  /** What was said and felt in it. */
  said = $state.raw<PartyMessage[]>([]);
  /** The party of this link, as the chat takes it. */
  readonly place: Place = ((link: SharedLink) => ({
    get id() { return link.#room; },
    get messages() { return link.said; },
    get me() { return link.people.find(({ you }) => you)?.id; },
    who: (id) => { const one = link.people.find((person) => person.id === id); return one && { name: one.name, art: one.art }; },
    say: async (what) => { const said = await ask<PartyMessage>('party/messages', what, link.#life.signal); link.said = withMessage(link.said, said); },
    removes: () => link.host,
    remove: async (id) => { await ask(`party/messages/${encodeURIComponent(id)}`, undefined, link.#life.signal, 'DELETE'); link.#forget(id); },
  } satisfies Place))(this);
  #forget = (id: string) => { this.said = this.said.filter((message) => message.id !== id); };
  readonly reads = $derived(this.shared?.mediaType === 'reading');
  readonly answered = $derived(!!this.guest?.answer);
  readonly says = $derived(!!this.stars || !!this.felt || !!this.words.trim());

  #life = new AbortController();
  #quiet: Promise<void> = Promise.resolve();
  #free: (() => void) | undefined;
  #polling = false;
  #closed = false;
  #skew = 0;
  #reading: string | undefined;

  /** `onown`: it waits for them on its own page. `onclaimed`: from here on the address needs no more than itself. */
  constructor(private asked: Asked, private on: { play: (work: string) => Promise<unknown>; own: (work: string) => void; claimed: () => void }) {
    // What is said comes over a line of its own for as long as they are in the party.
    $effect(() => {
      const id = this.place.id;
      if (!id) return;
      const line = openPartyLine(id, {
        base: '/api/share/party',
        onmessage: (next) => { this.said = withMessage(this.said, next); }, onremoved: this.#forget,
        // Whether they were taken out or it is over is for the link to say.
        onclosed: () => void this.#again(),
      });
      return () => { line.close(); this.said = []; };
    });
  }

  /** Nothing of their own account goes along: from here on what plays, plays through the link. Gives back what ends it. */
  begin(missing: boolean) {
    this.#quiet = stopPlayback().then(() => { if (!this.#life.signal.aborted) this.#free = setPlaybackApi(true); });
    if (missing) this.trouble = 'wrong'; else void this.look();
    const poll = setInterval(() => void this.#again(), AGAIN), clock = setInterval(() => { this.now = Date.now() + this.#skew; }, 1000);
    return () => {
      this.#life.abort(); clearInterval(poll); clearInterval(clock);
      void Promise.all([stopPlayback(), this.#shut()]).finally(() => this.#free?.());
    };
  }

  /** Opens it. Also for another try. */
  look = async () => {
    const { signal } = this.#life, { token, id, me } = this.asked, how = token ? { token } : id ? { id } : {};
    this.trouble = undefined; this.busy = true;
    try {
      const card = await ask<Card>('presentation', how, signal);
      if (token || id || me) await ask('claim', how, signal);
      const { cast, ...shared } = await ask<Shared & { cast: Cast }>(`state?credits=${encodeURIComponent(card.id)}`, undefined, signal);
      if (shared.id !== card.id) throw new ApiError('This link changed.', 410);
      this.asked = { id, me };
      this.on.claimed();
      this.#take(shared); this.cast = cast;
      const { guest } = this;
      if (guest?.yours) return this.on.own(shared.workId);
      this.card = card;
      this.name = guest?.you.name ?? '';
      this.art = guest?.you.picture ?? me?.art ?? pictures[Math.floor(Math.random() * pictures.length)]?.art;
      // It asks for a name, so it is there by itself.
      this.open = !!this.party;
    } catch (cause) {
      if (!signal.aborted) this.trouble = troubleOf(cause instanceof ApiError ? cause.status : undefined, codeOf(cause));
    } finally { if (!signal.aborted) this.busy = false; }
  };
  #take(shared: Shared) { this.shared = shared; this.#skew = Date.parse(shared.serverTime) - Date.now(); this.now = Date.now() + this.#skew; }

  async #again() {
    const { shared, trouble } = this, { signal } = this.#life;
    if (!shared || trouble || this.#polling || this.#closed) return;
    this.#polling = true;
    try {
      const next = await ask<Shared>('state', undefined, signal);
      if (signal.aborted) return;
      if (next.id !== shared.id) throw new ApiError('This link changed.', 410);
      this.#take(next);
      if (next.together && !next.host) alignPlayback({ positionSeconds: Math.min(next.durationSeconds, next.positionSeconds + (next.paused ? 0 : Math.max(0, (Date.parse(next.serverTime) - Date.parse(String(next.updatedAt))) / 1000))), paused: next.paused });
    } catch (cause) {
      // Without an answer for a moment, what plays goes on.
      if (signal.aborted || !(cause instanceof ApiError) || !(cause.status === 401 || cause.status === 410 || (this.reads && [403, 404, 409].includes(cause.status)))) return;
      await Promise.all([stopPlayback(), this.#shut()]);
      if (signal.aborted) return;
      if (codeOf(cause) === 'removed') { this.asks = false; this.trouble = 'out'; return; }
      // What they think of it can still be sent for a while.
      if (this.asks) this.#closed = true; else this.trouble = 'closed';
    } finally { this.#polling = false; }
  }

  play = async () => {
    const { shared } = this, { signal } = this.#life;
    if (!shared || this.busy) return;
    if (this.#closed) return this.leave();
    this.busy = true; this.asks = false;
    try {
      await this.#quiet;
      // Whoever plays along is seen by the others, so they come as whoever they are by then.
      if (this.party && !this.host && !this.coming) await this.#say({ name: this.name.trim() || undefined, picture: this.#face() });
      if (shared.mediaType !== 'reading') return await this.on.play(shared.workId);
      if (this.#reading && reader.session?.id === this.#reading) { reader.visible = true; return; }
      const session = await ask<ReadingSessionView>('reading', { shareId: shared.id }, signal);
      this.#reading = session.id;
      await attachReading(session, signal);
    } catch (cause) { if (!signal.aborted) told.failed('Opening', cause, this.play); } finally { this.busy = false; }
  };
  async #shut() {
    const id = this.#reading;
    this.#reading = undefined;
    if (id && reader.session?.id === id) await closeReading(true, false);
  }
  /** It came to its end. Whose link it is does not have to say anything. */
  over = () => { this.done = true; if (!this.host && this.guest) this.asks = true; };

  /** The host takes someone out, once they are sure. */
  takeOut = ({ id, name }: { id: string; name: string }) => {
    asker.now = { title: `Take ${name} out?`, message: 'What plays stops for them, and they can’t come back with the same browser. Whoever else has the link still can. This can’t be undone.', yes: 'Take out', danger: true,
      run: () => void ask(`party/people/${id}`, undefined, this.#life.signal, 'DELETE').then(() => { this.meeting = undefined; return this.#again(); }, (cause) => told.failed(`Taking ${name} out`, cause)) };
  };

  /** Done with the end. */
  leave = () => { this.asks = false; if (this.#closed) this.trouble = 'closed'; };

  /** Says something of themselves. Asked for one after the other, so the last one counts. */
  async #say(what: { name?: string; picture?: string; coming?: boolean }) {
    this.wrong = undefined;
    try { const guest = await ask<SharedGuest>('guest', what, this.#life.signal); if (this.shared) this.shared = { ...this.shared, guest } as Shared; return true; }
    catch (cause) { if (!this.#life.signal.aborted) this.wrong = message(cause); return false; }
  }
  /** The picture nobody picked goes along with the first thing that is said, unless they have one of their own. */
  #face = () => (this.asked.me || this.guest?.you.picture ? undefined : this.art);
  call = () => { const name = this.name.trim(); if (name && name !== this.guest?.you.name) void this.#say({ name, picture: this.#face() }); };
  wear = async (art: string | null) => { if (!art) return; this.art = art; if (!await this.#say({ picture: art })) throw new Error(this.wrong); };
  come = async () => {
    if (this.busy) return;
    const name = this.name.trim();
    if (!this.coming && !name) { this.open = true; this.wrong = 'Say who you are first.'; return; }
    this.busy = true;
    await this.#say(this.coming ? { coming: false } : { name, picture: this.#face(), coming: true });
    this.busy = false;
  };
  send = async () => {
    if (this.busy || !this.says) return;
    this.busy = true; this.wrong = undefined;
    try {
      const guest = await ask<SharedGuest>('answer', { stars: this.stars, felt: this.felt, words: this.words.trim() || undefined, name: this.name.trim() || undefined, picture: this.#face() }, this.#life.signal);
      if (this.shared) this.shared = { ...this.shared, guest } as Shared;
    } catch (cause) { if (!this.#life.signal.aborted) this.wrong = message(cause); } finally { this.busy = false; }
  };
}
