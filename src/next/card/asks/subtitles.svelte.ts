// The subtitles of what is about to play, or of what plays: which are there, which one is chosen, and what more can be found. The menu of a title or of the player and the dialog read the same one.
import { page } from '$app/state';
import { rememberSubtitle, pendingSubtitle } from '#lib/playback/subtitle-selection.svelte.js';
import { subtitleLanguages, takeSubtitle, type AddedSubtitle, type SubtitleOptions, type SubtitleResult, type SubtitleWaiting } from '#lib/playback/subtitles.js';
import { api, message } from '#lib/ui/client.js';
import { retryMenuRead } from '#lib/ui/controls/menu-read-retry.js';
import { ordered, subtitlesPath, type Edition } from './words';

/** Something the server was asked, and for what. When it is about something else by now, it no longer counts. */
type Asked<T> = { key: string; data?: T; busy: boolean; failed: string };
type Chosen = { id: string; index: number };

export class Subtitles {
  #options = $state.raw<Asked<SubtitleOptions>>();
  #found = $state.raw<Asked<SubtitleResult[]>>();
  #language = $state.raw<{ key: string; code: string }>();
  #chosen = $state.raw<Chosen & { key: string }>();
  #refused = $state.raw<{ key: string; text: string }>();
  #getting = $state.raw<{ of?: string; id: string }>();
  #active = false;
  #held = false;
  #reading?: AbortController;
  #searching?: AbortController;
  #coming?: Promise<void>;

  /** `id` is what plays: the film or the episode, not its series. `said` hears what happened, and whether it went wrong. */
  constructor(private of: { id: () => string | undefined; edition: () => Edition; said?: (text: string, wrong?: boolean) => void;
    /** It plays already: where the server keeps those, which one is on, and how one gets there. Without it a choice waits until it plays. */
    now?: { path: () => string | undefined; index: () => number; choose: (index: number) => void; added: (added: AddedSubtitle) => void | Promise<void> } }) {}

  readonly #path = $derived.by(() => { if (this.of.now) return this.of.now.path(); const id = this.of.id(); return id && subtitlesPath(id, this.of.edition()); });
  /** Where the server keeps them. Another place is another film, another version or a new stream of the same one. */
  readonly place = $derived(this.#path);
  readonly #key = $derived(`${page.data.user?.id ?? ''}:${this.#path ?? ''}`);
  readonly #has = $derived(this.#options?.key === this.#key ? this.#options : undefined);
  /** What the server said about them. */
  readonly options = $derived(this.#has?.data);
  readonly busy = $derived(!!this.#has?.busy);
  readonly failed = $derived(this.#has?.failed ?? '');
  readonly tracks = $derived(this.options?.tracks ?? []);
  readonly version = $derived(this.options?.version);
  readonly preferred = $derived(this.options?.preferred);
  /** More can be looked for. If not, `unavailable` says why. */
  readonly searchable = $derived(!!this.options?.scope);
  readonly unavailable = $derived(this.options?.unavailable);
  /** One of them can be chosen before it plays. */
  readonly selectable = $derived.by(() => !!this.options?.source || !!this.of.now);
  readonly languages = $derived(ordered(subtitleLanguages, this.preferred));

  /** The language that is looked in now. */
  readonly language = $derived(this.#language?.key === this.#key ? this.#language.code : undefined);
  readonly #results = $derived(this.language && this.#found?.key === this.#foundKey(this.language) ? this.#found : undefined);
  readonly results = $derived(this.#results?.data);
  readonly searching = $derived(!!this.#results?.busy || (!!this.language && !this.#results && this.busy));
  readonly searchFailed = $derived(this.#results?.failed || (this.language ? this.failed : ''));

  /** -1 is off, and without a choice there is none. */
  readonly selected = $derived.by(() => { if (this.of.now) return this.of.now.index(); const id = this.of.id(); return id ? pendingSubtitle(id, this.of.edition())?.index : undefined; });
  readonly chosen = $derived(this.#chosen?.key === this.#key ? this.#chosen : undefined);
  /** The one that is being fetched. */
  readonly downloading = $derived.by(() => (this.#getting && this.#getting.of === this.of.id() ? this.#getting.id : undefined));
  /** Why the last one could not be fetched. */
  readonly refused = $derived(this.#refused?.key === this.#key ? this.#refused.text : undefined);

  #foundKey(code: string) { return `${this.#key}:${this.options?.scope}:${code}`; }
  #old() { const ends = this.options?.expiresAt; return !!ends && ends <= Date.now(); }

  /** Its part of the menu shows. Asked once, and again after it failed or when the server's permission to search ran out. */
  open = async (): Promise<void> => {
    this.#active = true;
    const key = this.#key, path = this.#path;
    if (!path) return;
    if (this.#has?.busy) return this.#coming;
    if (this.options && !this.#old()) return;
    this.#reading?.abort();
    const { signal } = (this.#reading = new AbortController());
    this.#options = { key, busy: true, failed: '' };
    this.#coming = (async () => {
      try {
        const data = await retryMenuRead(() => api<SubtitleOptions>(path, undefined, 'GET', { signal }), signal, () => this.#key === key);
        if (!signal.aborted) this.#options = { key, data, busy: false, failed: '' };
      } catch (cause) { if (!signal.aborted) this.#options = { key, busy: false, failed: message(cause) }; }
    })();
    return this.#coming;
  };
  /** Its part of the menu goes. What came is kept, what is on its way is let go. While the dialog is there it stays. */
  close = () => {
    if (this.#held) return;
    this.#active = false;
    this.#reading?.abort(); this.#searching?.abort();
    if (this.#options?.busy) this.#options = undefined;
    if (this.#found?.busy) this.#found = undefined;
  };
  /** For the dialog: it stays open, whatever its menu does. Gives back how to let go. */
  hold = () => { this.#held = true; this.#active = true; return () => { this.#held = false; this.#language = undefined; this.close(); }; };

  /** Looks in one language, and lets go of the one before. The same one is not looked in twice, unless it failed. */
  look = async (code: string) => {
    const key = this.#key;
    this.#language = { key, code };
    await this.open();
    const path = this.#path, scope = this.options?.scope;
    if (!this.#active || !path || !scope || key !== this.#key || this.language !== code) return;
    const about = this.#foundKey(code);
    if (this.#found?.key === about && (this.#found.data || this.#found.busy)) return;
    this.#searching?.abort();
    const { signal } = (this.#searching = new AbortController());
    this.#found = { key: about, busy: true, failed: '' };
    try {
      const data = await retryMenuRead(() => api<SubtitleResult[]>(path, { language: code, scope }, 'POST', { signal }), signal, () => this.#key === key && this.language === code);
      if (!signal.aborted) this.#found = { key: about, data, busy: false, failed: '' };
    } catch (cause) { if (!signal.aborted) this.#found = { key: about, busy: false, failed: message(cause) }; }
  };
  leave = (code: string) => {
    if (this.#held || this.language !== code) return;
    this.#language = undefined; this.#searching?.abort();
    if (this.#found?.busy) this.#found = undefined;
  };

  /** Kept until it plays, as the classic menu does. */
  #remember(source: SubtitleOptions['source'], index: number) {
    const id = this.of.id();
    if (id && source) rememberSubtitle(id, this.of.edition(), { ...source, index });
  }
  select = (index: number) => (this.of.now ? this.of.now.choose(index) : this.#remember(this.options?.source, index));
  /** Found, fetched and chosen. */
  has = ({ id }: SubtitleResult) => this.chosen?.id === id && this.chosen.index === this.selected;
  /** Fetches one and chooses it. One that was fetched before and is still there is only chosen again. It goes on when the menu closes, and
      for as long as the server needs to have it. Whoever chose another one meanwhile keeps that. */
  download = async (result: SubtitleResult) => {
    const path = this.#path, before = this.chosen, of = this.of.id(), was = this.selected;
    let key = this.#key;
    if (this.downloading || !path) return;
    this.#refused = undefined;
    if (before?.id === result.id && this.tracks.some(({ index }) => index === before.index)) return this.select(before.index);
    const getting = (this.#getting = { of, id: result.id });
    try {
      let added = await takeSubtitle((body) => api<AddedSubtitle | SubtitleWaiting>(path, body), result.ticket);
      if (this.#key !== key) {
        // The same film loaded anew, as with another sound track. What was fetched has another address there.
        const mark = added.tracks.find(({ index }) => index === added.index)?.fingerprint, now = this.of.now && this.of.id() === of ? this.#path : undefined;
        if (!mark || !now) return;
        key = this.#key;
        const { tracks } = await api<SubtitleOptions>(now, undefined, 'GET'), same = tracks.find(({ fingerprint }) => fingerprint === mark);
        if (!same || this.#key !== key) return;
        added = { tracks, index: same.index };
      }
      if (this.options) this.#options = { key, data: { ...this.options, tracks: added.tracks }, busy: false, failed: '' };
      const chosen = this.selected === was;
      if (this.of.now) await this.of.now.added(chosen ? added : { ...added, index: this.of.now.index() }); else if (chosen) this.#remember(added.source, added.index);
      this.#chosen = { key, id: result.id, index: added.index };
      this.of.said?.(chosen ? 'Subtitle added and selected.' : 'Subtitle added.');
    } catch (cause) {
      if (this.#key !== key) return;
      this.#refused = { key, text: message(cause) };
      // The dialog shows it itself.
      if (!this.#held) this.of.said?.(message(cause), true);
    } finally { if (this.#getting === getting) this.#getting = undefined; }
  };
}
