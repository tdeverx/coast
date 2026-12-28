// The audiobook someone listens to: one book with one line of time, however many files it is in. It goes from one to the next by itself,
// and there is one place in it, kept as it goes. Make it while a component is being made, once.
import { untrack } from 'svelte';
import { Hands, type Playing } from 'coastal';
import { chapterFrom, fileAt, type AudiobookAnswer } from '#lib/audiobooks/model.js';
import { player, setPlaybackMuted, stopPlayback } from '#lib/playback/client.svelte.js';
import { registerSystemMediaActions } from '#lib/playback/system-media.js';
import { api, refreshAfterChange } from '#lib/ui/client.js';
import { told } from '../notes/told';
import type { Playback } from '../player/playback.svelte';

/** by hand: milliseconds between two times its place is kept while it plays */
const KEEPS = 15_000;
/** by hand: seconds that the keys of a keyboard go back and on, as in every other player here */
const BACK = 10, ON = 30;
/** by hand: more chapters than this are too thin to tell apart on a record */
const RINGS = 24;

export class Listening {
  readonly hands = new Hands();
  book = $state.raw<AudiobookAnswer>();
  /** Seconds from its very beginning. */
  at = $state(0);
  paused = $state(true);
  wrong = $state<string>();
  /** It has the whole screen, and is still drawn there while it goes back. */
  whole = $state(false);
  there = $state(false);
  fresh = $state(false);
  controls = $state(false);
  stands = $state(0);
  #loading = $state(false);
  readonly #sound: HTMLAudioElement | undefined = typeof Audio === 'undefined' ? undefined : new Audio();
  /** Which file is in the player, and where to begin once it can. */
  #file = -1;
  #into: number | undefined;
  /** The last place that was kept, and whether not keeping one was already said. */
  #kept = -1;
  #told = false;
  /** Goes up with every book asked for, so a slow answer never starts after a later one. */
  #round = 0;

  constructor(playback: Playback) {
    const sound = this.#sound;
    if (!sound) return;
    sound.preload = 'auto';
    $effect(() => {
      const stop = new AbortController(), on = (name: keyof HTMLMediaElementEventMap, does: () => void) => sound.addEventListener(name, does, { signal: stop.signal });
      on('loadedmetadata', () => { if (this.#into) sound.currentTime = this.#into; this.#into = undefined; });
      on('timeupdate', () => { const file = this.book?.files[this.#file]; if (file && this.#into === undefined) this.at = file.at + Math.min(sound.currentTime, file.seconds); });
      on('playing', () => { this.#loading = false; this.paused = false; this.wrong = undefined; });
      on('waiting', () => { this.#loading = true; });
      on('canplay', () => { this.#loading = false; });
      on('pause', () => { if (!sound.ended) { this.paused = true; void this.#keep(); } });
      on('ended', () => {
        const { book } = this, next = this.#file + 1;
        if (book?.files[next]) { this.at = book.files[next]!.at; this.#load(next, 0, true); }
        else if (book) { this.at = book.seconds; this.paused = true; void this.#keep(); }
      });
      on('error', () => { if (!this.book || !sound.getAttribute('src')) return; this.#loading = false; this.paused = true; this.wrong = sound.error?.code === MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED ? 'It can’t be played here' : 'The sound stopped coming'; });
      const leaves = () => { if (this.book) void this.#keep(true); };
      window.addEventListener('pagehide', leaves, { signal: stop.signal });
      const timer = setInterval(() => { if (this.book && !this.paused) void this.#keep(); }, KEEPS);
      return () => { stop.abort(); clearInterval(timer); sound.pause(); };
    });
    $effect(() => { sound.volume = playback.engine.volume; sound.muted = player.muted; });
    // Only one thing is heard at a time, and what was asked for last is that.
    $effect(() => { if (playback.engine.active || player.loading) untrack(() => { if (this.book) this.stop(); }); });
    $effect(() => { if (this.whole) this.there = true; });
    // The keys of a keyboard and what stands on a locked phone.
    $effect(() => {
      const { book } = this, system = typeof navigator === 'undefined' ? undefined : navigator.mediaSession;
      if (!book || !system) return;
      system.metadata = new MediaMetadata({ title: book.title, artist: book.authors.join(', '), artwork: book.art ? [{ src: book.art }] : [] });
      const off = registerSystemMediaActions(system, { play: this.flip, pause: this.flip, stop: this.stop, previoustrack: this.back, nexttrack: this.skip, seekbackward: () => this.seek(this.at - BACK), seekforward: () => this.seek(this.at + ON), seekto: ({ seekTime }) => { if (seekTime !== undefined) this.seek(seekTime); } });
      return () => { off(); system.metadata = null; };
    });
  }

  readonly #chapter = $derived.by(() => this.book?.chapters.findLastIndex(({ at }) => at <= this.at) ?? -1);
  get chapter() { return this.#chapter; }
  readonly playing = $derived.by((): Playing | undefined => {
    const { book } = this;
    if (!book) return;
    const chapter = book.chapters.length > 1 ? book.chapters[this.#chapter]?.title : undefined;
    return { id: book.id, kind: 'song', one: 'chapter', title: book.title, line: chapter ?? (book.authors.join(', ') || undefined), art: book.art ?? '', paused: this.paused, loading: this.#loading, wrong: this.wrong, at: this.at, length: book.seconds, chapters: book.chapters.length > 1 ? book.chapters : undefined };
  });
  /** Its last look, while it leaves the screen. */
  #last = $state.raw<Playing>();
  get last() { return this.playing ?? this.#last; }
  /** On the whole screen it turns like a song does, with a ring for each chapter. */
  readonly record = $derived.by(() => {
    const { book } = this;
    if (!book) return;
    const { chapters } = book, some = chapters.length <= RINGS;
    return { name: book.title, art: book.art ?? '', on: some ? Math.max(0, this.#chapter) : 0, onpick: some ? this.pick : undefined,
      tracks: some ? chapters.map(({ at, title }, i) => ({ name: title, length: Math.max(1, (chapters[i + 1]?.at ?? book.seconds) - at) })) : [{ name: book.title, length: book.seconds }] };
  });
  /** Whether this one is heard now, or is on hold. */
  heard = (id: string): 'now' | 'held' | undefined => (this.book?.id === id ? (this.paused ? 'held' : 'now') : undefined);

  /** Begins it where someone was, or at `from`. The one that is on already goes there. */
  open = async (book: AudiobookAnswer, from?: number) => {
    if (this.book?.id === book.id) { if (from !== undefined) this.seek(from); if (this.paused) this.flip(); return; }
    const round = ++this.#round;
    this.#leave();
    await stopPlayback();
    if (round !== this.#round) return;
    const at = from ?? (book.finished ? 0 : book.at);
    this.#kept = -1; this.#told = false; this.fresh = true;
    this.book = book; this.at = at;
    this.#to(at, true);
  };
  #load(file: number, into: number, plays: boolean) {
    const sound = this.#sound, one = this.book?.files[file];
    if (!sound || !one) return;
    this.#file = file; this.#into = into; this.#loading = true; this.wrong = undefined;
    sound.src = one.url;
    if (plays) this.#play(); else this.paused = true;
  }
  #play() {
    this.paused = false;
    // A browser that wants a press first says so here, and then it waits for one.
    this.#sound?.play().catch((cause: unknown) => { if (cause instanceof DOMException && cause.name === 'NotAllowedError') { this.paused = true; this.#loading = false; } });
  }
  #to(seconds: number, plays: boolean) {
    const { book } = this, sound = this.#sound;
    if (!book || !sound) return;
    const { file, into } = fileAt(book.files, seconds);
    if (file !== this.#file || this.wrong) this.#load(file, into, plays);
    else { if (this.#into === undefined) sound.currentTime = into; else this.#into = into; if (plays) this.#play(); }
  }

  flip = () => {
    const { book } = this;
    if (!book) return;
    if (!this.paused) return this.#sound?.pause();
    // At its end it starts over.
    if (this.at >= book.seconds) this.at = 0;
    this.#to(this.at, true);
  };
  seek = (to: number) => {
    const { book } = this;
    if (!book) return;
    this.at = Math.min(book.seconds, Math.max(0, to));
    this.#to(Math.min(this.at, book.seconds - 1), !this.paused); // by hand: a second before its end, so there is something to go to
    if (this.paused) void this.#keep();
  };
  pick = (chapter: number) => { const to = this.book?.chapters[chapter]?.at; if (to !== undefined) this.seek(to); };
  back = () => { const to = this.book && chapterFrom(this.book.chapters, this.at, -1); if (to !== undefined) this.seek(to); };
  skip = () => { const to = this.book && chapterFrom(this.book.chapters, this.at, 1); if (to !== undefined) this.seek(to); };
  full = () => { this.fresh = false; this.whole = true; };
  leave = () => { this.fresh = false; this.whole = false; };
  gone = () => { this.there = false; };
  stop = () => { this.#round++; this.fresh = true; this.whole = false; this.#leave(); };
  mute = () => setPlaybackMuted(!player.muted);

  #leave() {
    const sound = this.#sound;
    if (!this.book || !sound) return;
    this.#last = this.playing;
    const kept = this.#keep();
    this.book = undefined; this.#file = -1; this.#into = undefined; this.paused = true; this.#loading = false; this.wrong = undefined;
    sound.pause(); sound.removeAttribute('src'); sound.load();
    // The pages say where someone is, so they look again once that is known.
    void kept.then(() => refreshAfterChange('reading')).catch(() => {});
  }
  /** `late`: the page goes away, so this one has to get there without it. */
  async #keep(late = false) {
    const { book, at } = this;
    if (!book || Math.abs(at - this.#kept) < 1 || (this.#kept < 0 && at === (book.finished ? 0 : book.at))) return;
    const before = this.#kept;
    this.#kept = at;
    const path = `audiobooks/${book.id}/place`;
    try {
      if (late) await fetch(`/api/v1/${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ seconds: at }), keepalive: true });
      else await api(path, { seconds: at });
      this.#told = false;
    } catch (cause) {
      this.#kept = before;
      if (!this.#told && !late) { this.#told = true; told.failed('Your place', cause); }
    }
  }
}
