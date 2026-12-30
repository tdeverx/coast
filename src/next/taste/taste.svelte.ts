// What someone says about their taste: what they love, like, dislike and hate, and what they are not interested in. One for the whole app, so a card, a page and the sidebar never say different things. No looks in here.
import type { IconName } from 'coastal';
import type { Said, Trait } from '#lib/social/taste-said.js';
import type { TasteAnswer, TasteChoice, TasteRefused, TitleAnswer } from '#lib/social/taste-page.js';
import { api } from '#lib/ui/client.js';
import { told } from '../notes/told';

export const answers: { value: Said; label: string; icon: IconName }[] = [{ value: 2, label: 'Love', icon: 'heart' }, { value: 1, label: 'Like', icon: 'thumbsUp' }, { value: -1, label: 'Dislike', icon: 'thumbsDown' }, { value: -2, label: 'Hate', icon: 'closeCircle' }];
export const answerOf = (how: Said) => answers.find(({ value }) => value === how)!;
const icons: Record<string, IconName> = { genre: 'film', tag: 'sparkle', studio: 'collection', by: 'user', person: 'user' };
export const signOf = (trait: Trait): IconName => icons[trait.slice(0, trait.indexOf(':'))] ?? 'sparkle';
/** What an answer is about. */
export type What = Pick<TasteChoice, 'trait' | 'name' | 'picks'>;
/** The title a page about it is about. */
export type About = { id: string; name: string; kind: string; href?: string };

export class Taste {
  /** Everything for the page and the list. */
  all = $state.raw<TasteAnswer>();
  failed = $state(false);
  /** The latest cards turned down, fetched only for the list. */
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
  #titles = $state.raw<Record<string, TitleAnswer | null>>({});
  #ready = false;
  #pending = $state.raw<Record<string, { how: TitleAnswer | null }>>({});
  #missed = false;
  #list = 0;
  #ids = $derived(new Set(this.refused?.ids));
  #answers = $state.raw<Partial<Record<Trait, Said>>>();
  #reading?: Promise<void>;
  #channel?: BroadcastChannel;
  #generation = 0;
  #last: Promise<unknown> = Promise.resolve();
  #waiting = 0;
  #asked = 0;

  how = (trait: Trait): Said | undefined => (trait in this.#now ? this.#now[trait] ?? undefined : this.#answers ? this.#answers[trait] : this.all?.said.find((one) => one.trait === trait)?.how);
  title = (id: string): TitleAnswer | undefined => {
    if (id in this.#pending) return this.#pending[id]!.how ?? undefined;
    if (this.#ready || id in this.#titles) return this.#titles[id] ?? undefined;
    return this.#ids.has(id) ? 'not' : undefined;
  };
  isNot = (id: string) => this.title(id) === 'not';
  hidden = (id: string) => this.isNot(id) || this.title(id) === -2;
  choice = (subject: What | About) => 'trait' in subject ? this.how(subject.trait) : this.title(subject.id);

  /** Other tabs only need to know to read their own answers again. */
  watch(viewer?: string) {
    if (!viewer) return;
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = this.#channel = new BroadcastChannel('coast-taste');
      channel.onmessage = () => {
        if (this.#waiting) { this.#missed = true; return; }
        this.revision += 1;
        if (this.#ready || this.#answers || this.#reading) void this.read(true);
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
      this.#titles = {};
      this.#pending = {};
      this.#ready = this.#missed = false;
      this.#waiting = 0;
      this.#last = Promise.resolve();
      this.#list++;
      this.revision = this.settled = 0;
      this.publication = '';
      this.begun = false;
      this.failed = false;
    };
  }

  /** A menu only needs the keys and answers, never a whole page of suggestions. */
  read = (again = false) => {
    if (this.#waiting) { if (!this.#ready) this.#missed = true; return; }
    if (!again && (this.#ready || this.#reading)) return this.#reading;
    const generation = this.#generation;
    const pending = api<{ traits: Record<Trait, Said>; titles: Record<string, TitleAnswer> }>('profile/taste/answers', undefined, 'GET').then(({ traits, titles }) => {
      if (this.#reading !== pending || generation !== this.#generation || this.#waiting) return;
      this.#answers = traits;
      this.#titles = titles;
      this.#ready = true;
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
  #refusals = async () => {
    const turn = ++this.#list;
    try {
      const refused = await api<TasteRefused>('profile/taste/not', undefined, 'GET');
      if (turn === this.#list) this.refused = refused;
    } catch { /* A menu then only offers it once more. */ }
  };
  again = () => Promise.all([this.load(), this.#refusals(), this.read(true)]);

  /** One after the other, so the last answer is the one that stays. What is made of it is asked for once all of them are there. */
  #change<T>(send: () => Promise<T>, apply: (value: T) => void, back: (cause: unknown) => void) {
    const generation = this.#generation;
    this.#waiting += 1;
    if (this.#reading) this.#missed = true;
    this.#reading = undefined;
    return this.#last = this.#last.then(async () => {
      if (generation !== this.#generation) return;
      try {
        const answer = await send();
        if (generation !== this.#generation) return;
        apply(answer);
        this.begun = true;
        this.#channel?.postMessage(null);
      } catch (cause) {
        if (generation === this.#generation) back(cause);
      } finally {
        if (generation === this.#generation) this.#waiting -= 1;
        if (generation === this.#generation && !this.#waiting) {
          this.revision += 1;
          if (this.#missed) { this.#missed = false; void this.read(true); }
          if (this.all) void this.load();
          if (this.refused) void this.#refusals();
        }
      }
    });
  }
  #send(body: object, back: () => void) {
    return this.#change(() => api('profile/taste', body), () => {}, (cause) => {
      back();
      told.failed('Your taste', cause);
    });
  }
  /** Without an answer it is taken back. */
  tell = ({ trait, name }: What, how?: Said) => {
    const before = this.how(trait);
    if (before === how) return;
    this.#now = { ...this.#now, [trait]: how ?? null };
    void this.#send({ trait, name, how: how ?? null }, () => { this.#now = { ...this.#now, [trait]: before ?? null }; });
  };
  choose = (from: Trait, person: Trait) => {
    void this.#change(() => api('profile/taste/person', { from, person }), () => {}, cause => told.failed('Your taste', cause));
  };
  /** Asked whether it is still true, and it is. */
  keep = (trait: Trait) => {
    const { all } = this;
    if (all) this.all = { ...all, doubts: all.doubts.filter((one) => one.trait !== trait) };
    void this.#send({ trait, how: 'sure' }, () => { this.all = all; });
  };

  /** Only the last change of a title clears its optimistic answer. A failed
   * change then falls back to the last server acknowledgement. */
  answer = (id: string, how: TitleAnswer | null, expected?: TitleAnswer | null, done?: (before: TitleAnswer | null) => void) => {
    const edit = { how };
    this.#pending = { ...this.#pending, [id]: edit };
    const clear = () => {
      if (this.#pending[id] !== edit) return false;
      const { [id]: _, ...left } = this.#pending;
      this.#pending = left;
      return true;
    };
    return this.#change(
      () => api<{ before: TitleAnswer | null; how: TitleAnswer | null }>('profile/taste/title', { workId: id, how, expected }),
      (saved) => {
        this.#titles = { ...this.#titles, [id]: saved.how };
        if (clear() && saved.how === how && saved.before !== how) done?.(saved.before);
      },
      (cause) => { clear(); told.failed('That', cause); },
    );
  };
  /** The previous choice belongs to the same viewer and title, even on undo. */
  refuse = (about: About, asks = true) => {
    const generation = this.#generation;
    return this.answer(about.id, 'not', undefined, (before) => {
      told.say({ icon: 'eyeOff', title: 'Not suggested again', line: about.name },
        async () => {
          if (generation !== this.#generation) return;
          await this.answer(about.id, before, 'not');
          if (generation === this.#generation && (this.title(about.id) ?? null) !== before) {
            throw new Error('Your answer has changed since then.');
          }
        },
        asks ? { text: 'Say why', run: () => { if (generation === this.#generation) this.open?.('less', about); } } : undefined);
    });
  };
  allow = (id: string) => this.answer(id, null, 'not');
}
export const taste = new Taste();

/** The rows Coast picks for someone, and those of them whose cards have room to say why. */
export const suggests = new Set(['top', 'because', 'like', 'meets', 'here', 'found', 'by', 'genre', 'mixed', 'newest', 'out', 'friendly', 'miss', 'in-time']);
export const explains = new Set(['here', 'found', 'by', 'genre', 'mixed', 'newest', 'out', 'friendly', 'miss']);
/** What a menu can turn down: a whole title that Coast could suggest. */
export const turnsDown = (kind: string) => ['film', 'series', 'album', 'artist', 'book', 'comic', 'game'].includes(kind);
