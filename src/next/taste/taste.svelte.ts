// What someone says about their taste: what they love, like, dislike and hate, and what they are not interested in. One for the whole app, so a card, a page and the sidebar never say different things. No looks in here.
import type { IconName } from 'coastal';
import type { Said, Trait } from '#lib/social/taste-said.js';
import type { TasteAnswer, TasteChoice, TasteRefused } from '#lib/social/taste-page.js';
import { api } from '#lib/ui/client.js';
import { told } from '../notes/told';

export const answers: { value: Said; label: string; icon: IconName }[] = [{ value: 2, label: 'Love', icon: 'heart' }, { value: 1, label: 'Like', icon: 'thumbsUp' }, { value: -1, label: 'Dislike', icon: 'thumbsDown' }, { value: -2, label: 'Hate', icon: 'closeCircle' }];
export const answerOf = (how: Said) => answers.find(({ value }) => value === how)!;
const icons: Record<string, IconName> = { genre: 'film', tag: 'sparkle', studio: 'collection', by: 'user', person: 'user' };
export const signOf = (trait: Trait): IconName => icons[trait.slice(0, trait.indexOf(':'))] ?? 'sparkle';
/** What an answer is about. */
export type What = Pick<TasteChoice, 'trait' | 'name'>;
/** The title a page about it is about. */
export type About = { id: string; name: string; kind: string; href?: string };

export class Taste {
  /** Everything for the page and the list. */
  all = $state.raw<TasteAnswer>();
  failed = $state(false);
  /** What was turned down, once a menu or the list asked. */
  refused = $state.raw<TasteRefused>();
  /** Another one each time what they say has changed, so what is made of it is asked for again. */
  revision = $state(0);
  /** A replacement profile, or the first batch that no longer needs a retry. */
  publication = $state('');
  settled = $state(0);
  /** They said something since the page loaded, which counts before Coast has learned anything. */
  begun = $state(false);
  /** What a page in the sidebar is about, and how to open that page. The shell sets that. */
  about = $state.raw<About>();
  open?: (page: 'why' | 'less', about: About) => void;
  /** Said here, over what the server knew. */
  #now = $state.raw<Record<Trait, Said | null>>({});
  #not = $state.raw<Record<string, boolean>>({});
  #ids = $derived(new Set(this.refused?.ids));
  #answers = $state.raw<Partial<Record<Trait, Said>>>();
  #reading?: Promise<void>;
  #channel?: BroadcastChannel;
  #generation = 0;
  #last: Promise<unknown> = Promise.resolve();
  #waiting = 0;
  #asked = 0;

  how = (trait: Trait): Said | undefined => (trait in this.#now ? this.#now[trait] ?? undefined : this.#answers ? this.#answers[trait] : this.all?.said.find((one) => one.trait === trait)?.how);
  isNot = (id: string) => this.#not[id] ?? this.#ids.has(id);

  /** Other tabs only need to know to read their own answers again. */
  watch(viewer?: string) {
    if (!viewer) return;
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = this.#channel = new BroadcastChannel('coast-taste');
      channel.onmessage = () => {
        if (this.#waiting) return;
        this.revision += 1;
        if (this.#answers || this.#reading) void this.read(true);
        if (this.all) void this.load();
        if (this.refused) void this.#refusals();
      };
    }
    return () => {
      this.#channel?.close();
      this.#channel = undefined;
      this.#generation++;
      this.#asked++;
      this.#reading = undefined;
      this.#answers = undefined;
      this.all = this.refused = this.about = undefined;
      this.#now = {};
      this.#not = {};
      this.begun = false;
      this.failed = false;
    };
  }

  /** A menu only needs the keys and answers, never a whole page of suggestions. */
  read = (again = false) => {
    if (!again && (this.#answers || this.#reading)) return this.#reading;
    const generation = this.#generation;
    const pending = api<{ traits: Record<Trait, Said> }>('profile/taste/answers', undefined, 'GET').then(({ traits }) => {
      if (this.#reading !== pending || generation !== this.#generation || this.#waiting) return;
      this.#answers = traits;
      this.#now = {};
    }, () => { /* The next menu can try again. */ }).finally(() => {
      if (this.#reading === pending) this.#reading = undefined;
    });
    return this.#reading = pending;
  };

  load = async () => {
    const turn = ++this.#asked;
    this.failed = false;
    try { const all = await api<TasteAnswer>('profile/taste', undefined, 'GET'); if (turn === this.#asked && !this.#waiting) { this.all = all; this.#answers = Object.fromEntries(all.said.map(({ trait, how }) => [trait, how])); this.#now = {}; } }
    catch { if (turn === this.#asked) this.failed = true; }
  };
  /** Once is enough for a menu. */
  look = async () => { if (!this.refused) await this.#refusals(); };
  #refusals = async () => {
    const generation = this.#generation;
    try {
      const refused = await api<TasteRefused>('profile/taste/not', undefined, 'GET');
      if (generation !== this.#generation) return;
      this.refused = refused;
      this.#not = {};
    } catch { /* A menu then only offers it once more. */ }
  };
  again = () => Promise.all([this.load(), this.#refusals()]);

  /** One after the other, so the last answer is the one that stays. What is made of it is asked for once all of them are there. */
  #send(body: object, back: () => void) {
    const generation = this.#generation;
    this.#waiting += 1;
    this.#reading = undefined;
    return this.#last = this.#last.then(() => generation === this.#generation && api('profile/taste', body)).then(() => true, (cause) => { if (generation !== this.#generation) return false; back(); told.failed('Your taste', cause); return false; }).then((done) => {
      this.#waiting -= 1;
      if (generation !== this.#generation) return;
      if (done) { this.begun = true; this.#channel?.postMessage(null); }
      if (!this.#waiting) { this.revision += 1; if (this.all) void this.load(); }
    });
  }
  /** Without an answer it is taken back. */
  tell = ({ trait, name }: What, how?: Said) => {
    const before = this.how(trait);
    if (before === how) return;
    this.#now = { ...this.#now, [trait]: how ?? null };
    void this.#send({ trait, name, how: how ?? null }, () => { this.#now = { ...this.#now, [trait]: before ?? null }; });
  };
  /** Asked whether it is still true, and it is. */
  keep = (trait: Trait) => {
    const { all } = this;
    if (all) this.all = { ...all, doubts: all.doubts.filter((one) => one.trait !== trait) };
    void this.#send({ trait, how: 'sure' }, () => { this.all = all; });
  };

  /** Not interested, or taken back. It is gone from what Coast suggests at once. */
  async #refuse(id: string, on: boolean) {
    const before = this.isNot(id);
    this.#not = { ...this.#not, [id]: on };
    try { await api('profile/taste/not', { workId: id, on }); if (this.refused) void this.#refusals(); }
    catch (cause) { this.#not = { ...this.#not, [id]: before }; throw cause; }
  }
  /** `asks`: whether the note offers to say why, for where the page that does that isn't up already. */
  refuse = async (about: About, asks = true) => {
    try { await this.#refuse(about.id, true); } catch (cause) { told.failed('That', cause); return; }
    told.say({ icon: 'eyeOff', title: 'Not suggested again', line: about.name }, () => this.#refuse(about.id, false), asks ? { text: 'Say why', run: () => this.open?.('less', about) } : undefined);
  };
  allow = async (id: string) => { try { await this.#refuse(id, false); } catch (cause) { told.failed('That', cause); } };
}
export const taste = new Taste();

/** The rows Coast picks for someone, and those of them whose cards have room to say why. */
export const suggests = new Set(['top', 'because', 'like', 'meets', 'here', 'found', 'by', 'genre', 'mixed', 'newest', 'out', 'friendly', 'miss', 'in-time']);
export const explains = new Set(['here', 'found', 'by', 'genre', 'mixed', 'newest', 'out', 'friendly', 'miss']);
/** What a menu can turn down: a whole title that Coast could suggest. */
export const turnsDown = (kind: string) => ['film', 'series', 'album', 'artist', 'book', 'comic', 'game'].includes(kind);
