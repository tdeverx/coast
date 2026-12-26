// What is playing, for the small player, the one on the whole screen and the first row in the hub. It stands on the engine the
// classic player stands on, so resuming, progress, watch history and parties are the same code. Make it while a component is
// being made, once, and hand `reel` the elements.
import { untrack } from 'svelte';
import { page } from '$app/state';
import { Hands, type Chapter, type NoteContent, type Playing } from 'coastal';
import { advanceMusic, playMedia, playMusic, playMusicArtist, playMusicQueue } from '#lib/playback/client.svelte.js';
import { createPlaybackEngine } from '#lib/playback/engine.svelte.js';
import { videoAutoplayReached } from '#lib/playback/listening.js';
import { sequencePath, type SequenceSource } from '#lib/media/sequence.js';
import { api, change, refreshAfterChange } from '#lib/ui/client.js';
import type { MediaView, PlaybackView } from '#lib/ui/types.js';
import { told } from '../notes/told';
import { largeOf } from '../pictures';
import type { How } from '../plays.svelte';
import { placeOf, seasonName, type Detail } from '../title/pages';

/** Seconds before the end when the next one is offered. */
const NEXT = 45;

export class Playback {
  readonly engine = createPlaybackEngine({ keys: false });
  /** It has the whole screen. */
  whole = $state(false);
  /** Someone just started it or is stopping it, so it comes and goes where it stands. Between the small player and the whole screen it moves. */
  fresh = $state(false);
  /** It is still drawn on the whole screen, while its picture goes back into the small player. */
  there = $state(false);
  /** What the whole screen and the pill with its controls share. */
  readonly hands = new Hands();
  /** Whether those controls are there, and how high they stand, in px. */
  controls = $state(false);
  /** What it is one of: the episodes of its season. */
  among: { title: string; show?: string; list: MediaView[] } | undefined = $state.raw();
  /** Another one of them. */
  pick = (id: string) => { if (id !== this.engine.player.session?.mediaId) void this.media(id, { continuationId: this.among?.show }); };
  /** Someone writes in the chat, so the controls keep still. */
  writes = $state(false);
  stands = $state(0);
  /** Asked to stay with the credits of this one. */
  #stays = $state<string>();
  /** Already gone on from this one, so the end does not do it twice. */
  #went = '';

  constructor() {
    // The end of one goes on to the next, when that is how this person has it.
    $effect(() => {
      const { engine } = this, session = engine.player.session;
      if (!session || engine.audioMode || engine.sharedMode || engine.partyRoom) return;
      const next = engine.next, ended = engine.player.role === 'postplay';
      if (!ended || !next?.available || next.playbackPending || this.#stays === session.id || this.#went === session.id) return;
      const settings = page.data.user?.settings;
      if (!(settings?.autoplayNext ?? true) || !(engine.saved || engine.saving)) return;
      if (!videoAutoplayReached(engine.current, session.durationSeconds ?? engine.duration, engine.playedSeconds, engine.credits)) return;
      this.#went = session.id;
      void engine.playContinuation(next);
    });
    $effect(() => { if (this.#now) this.#last = this.#now; });
    // The party went somewhere: that is where it is now.
    $effect(() => { void this.engine.partyRoom?.updatedAt; untrack(() => { if (this.#aim !== undefined && !this.#waits) this.#aim = undefined; }); });
    // An episode comes with the others of its season, for the page that lists them. Read once per season.
    $effect(() => {
      const id = this.engine.player.session?.mediaId, episode = this.engine.currentCard.kind === 'episode';
      if (!id || !episode) { if (!id) this.among = undefined; return; }
      if (untrack(() => this.among?.list.some((one) => one.id === id))) return;
      const going = new AbortController(), read = (what: string) => api<Detail | { reading: unknown }>(`media/${what}`, undefined, 'GET', { signal: going.signal });
      void (async () => {
        const one = await read(id);
        const season = 'reading' in one ? undefined : one.parents.find(({ kind }) => kind === 'season');
        const all = season && await read(season.id);
        if (season && all && !('reading' in all) && !going.signal.aborted) this.among = { title: seasonName(season.seasonNumber ?? 1), show: 'reading' in one ? undefined : one.parents.find(({ kind }) => kind === 'show')?.id, list: all.episodes };
      })().catch(() => { /* Without the list there is no page for it, and the film plays on. */ });
      return () => going.abort();
    });
    // Whoever asks for the whole screen, there is something on it.
    $effect.pre(() => { if (this.whole) this.there = true; });
    // Nothing plays any more: the whole screen is given back.
    $effect(() => { if (!this.engine.active) this.whole = false; });
    // What was asked for elsewhere and starts by itself, like a seat in a party, is seen like anything someone started.
    $effect(() => { if (this.engine.active && this.#due) { this.#due = false; untrack(this.#seen); } });
  }

  /** Who has the controls, when that is someone else. */
  readonly host = $derived.by(() => {
    const room = this.engine.partyRoom;
    return this.engine.followingHost ? room?.participants.find(({ userId }) => userId === room.hostId)?.username ?? 'The host' : undefined;
  });
  /** In a party: where it was just sent to, until the others have been told. Presses on skip add up from here. */
  #aim: number | undefined = $state();
  #telling: ReturnType<typeof setTimeout> | undefined;
  /** Still collecting presses. */
  #waits = false;
  readonly #now = $derived.by((): Playing | undefined => {
    const { engine } = this, session = engine.player.session;
    if (!session || !engine.active) return;
    const song = engine.audioMode, length = engine.duration || session.durationSeconds || 0;
    return {
      id: session.mediaId, kind: song ? 'song' : 'film', ...namesOf(session), art: session.artwork ?? '',
      paused: engine.player.paused, loading: engine.player.loading || !!engine.switchingVideo, wrong: engine.error || undefined,
      at: Math.min(this.#aim ?? engine.current, length), length,
      chapters: chaptersOf(session.chapters), segments: session.segments,
    };
  });
  get playing() { return this.#now; }
  /** The last thing that played, which stays drawn while its picture leaves. */
  #last = $state.raw<Playing>();
  get last(): Playing | undefined { return this.#now ?? this.#last; }
  /** What is being said right now. */
  readonly words = $derived(this.engine.captions.map((cue) => cue.text.replace(/<[^>]+>/g, '')).join('\n') || undefined);
  readonly next = $derived(this.engine.audioMode ? undefined : this.engine.next ?? undefined);

  /** What comes after what plays: the rest of its season, or the one thing that is next. */
  readonly after = $derived.by((): MediaView[] => {
    const { among, next } = this, at = among?.list.findIndex(({ id }) => id === this.#now?.id) ?? -1;
    return among && at >= 0 && at < among.list.length - 1 ? among.list.slice(at + 1) : next ? [next] : [];
  });

  /** Near the end of an episode, the next one. Only on the whole screen, where someone is looking. */
  readonly offer = $derived.by((): NoteContent[] => {
    const now = this.#now, next = this.next, session = this.engine.player.session;
    if (!this.whole || !now || !session || now.kind === 'song' || !next?.available || this.host || this.#stays === session.id) return [];
    const left = now.length - now.at;
    if (left > NEXT && !this.engine.outro) return [];
    return [{ id: `next-${next.id}`, title: next.kind === 'episode' ? 'Next episode' : 'Up next', line: [placeOf(next, true), next.title].filter(Boolean).join('  '), art: largeOf(next.backdrop ?? next.poster), left: Math.max(0, left),
      actions: [{ text: 'Play now', icon: 'play', tone: 'success', run: this.skip }, { text: 'Stay', icon: 'close', run: this.stay }] }];
  });

  flip = () => {
    const { engine } = this, session = engine.player.session;
    // At its end it starts over, as a new time through.
    if (session && engine.player.role === 'postplay' && !engine.audioMode) return void this.media(session.mediaId, { fromStart: true, sequence: session.sequence });
    void engine.toggle();
  };
  seek = (at: number) => {
    const { engine } = this;
    if (!engine.partyRoom || engine.followingHost) return engine.seek(at);
    // The party hears the last place after a quarter of a second, so a few presses on skip are one jump for everyone. Until
    // the party has answered, the line shows where it is going.
    this.#aim = at;
    this.#waits = true;
    clearTimeout(this.#telling);
    this.#telling = setTimeout(() => {
      this.#waits = false;
      engine.seek(at);
      this.#telling = setTimeout(() => { this.#aim = undefined; }, 1500);
    }, 250);
  };
  /** On to the next: the next song, or the next episode. */
  skip = () => {
    if (this.engine.audioMode) return void advanceMusic().catch((cause) => told.failed('Playing', cause));
    const next = this.next;
    if (next) void this.engine.playContinuation(next);
  };
  /** Back to its start, or right at the start to the one before. */
  back = () => {
    if (this.engine.audioMode && this.engine.current <= 5 && this.engine.player.audioIndex > 0) return void advanceMusic(-1).catch((cause) => told.failed('Playing', cause));
    this.engine.seek(0);
  };
  stay = () => { this.#stays = this.engine.player.session?.id; };
  stop = () => { this.fresh = true; this.whole = false; void this.engine.close(); };
  full = () => { this.fresh = false; this.whole = true; };
  leave = () => { this.fresh = false; this.whole = false; };

  /** In the hub it is the first thing going on. */
  get row(): NoteContent[] {
    const now = this.#now;
    return now ? [{ id: `playing-${now.id}`, title: now.title, line: now.line ?? 'Playing', art: now.art, done: now.length ? now.at / now.length : 0, actions: [
      { text: now.paused ? 'Play' : 'Pause', icon: now.paused ? 'play' : 'pause', run: this.flip }, { text: 'Stop', icon: 'exit', run: this.stop }] }] : [];
  }

  // Starting something, from a card, a menu or a page.
  media = async (id: string, how: How = {}) => { try { await this.#film(id, how); } catch (cause) { told.failed('Playing', cause); } };
  /** Someone asked for it. What has a picture gets the whole screen, what is only heard starts small. */
  #film = async (id: string, how: Parameters<typeof playMedia>[1]) => { await playMedia(id, how); this.#seen(); };
  #due = false;
  /** Something is about to start that was asked for elsewhere. With a picture it gets the whole screen once it is there. */
  soon = () => { this.#due = true; };
  #seen = () => { if (this.engine.active && !this.engine.audioMode && !this.whole) { this.fresh = true; this.whole = true; } };
  /** A collection or a list, from where you are in it. */
  sequence = async (source: SequenceSource, from?: string) => {
    try {
      if (source.kind === 'playlist') {
        if (page.data.experimentalMusic) {
          const music = await api<Parameters<typeof playMusicQueue>[0] | null>(`music/queue?listId=${source.id}`, undefined, 'GET');
          if (music) return void await playMusicQueue(music);
        }
        await change(`lists/${source.id}/playback`, { restart: false });
        void refreshAfterChange('tracking');
      }
      const result = await api<{ next: MediaView | null }>(sequencePath(source, { from }), undefined, 'GET');
      if (result.next?.available) await this.#film(result.next.id, { sequence: result.next.sequence, continuationId: source.kind === 'collection' ? source.id : undefined });
      else told.say(result.next ? { icon: 'play', title: `${result.next.title} is next`, line: 'It isn’t here to play' } : { icon: 'check', title: 'All of it is watched', line: 'Mark it to watch again to start over' });
    } catch (cause) { told.failed('Playing', cause); }
  };
  /** An album, a track or all of an artist. */
  music = async (workId: string, how: { artist?: boolean; shuffle?: boolean } = {}) => {
    try { await (how.artist ? playMusicArtist(workId, how.shuffle) : playMusic(workId, false, how.shuffle)); this.#seen(); } catch (cause) { told.failed('Playing', cause); }
  };
}

/** Where each part begins. The server only says where; they have no names. */
const chaptersOf = (chapters?: { start: number }[]): Chapter[] | undefined => (chapters?.length ? chapters.map(({ start }, at) => ({ at: start, title: `Chapter ${at + 1}` })) : undefined);
/** An episode goes by its series, with where it is in it. A song by who plays it. */
function namesOf({ title, detail, nowPlaying }: PlaybackView): Pick<Playing, 'title' | 'line'> {
  if (nowPlaying?.seriesTitle) return { title: nowPlaying.seriesTitle, line: [nowPlaying.episodeCode, title].filter(Boolean).join('  ') };
  return { title, line: nowPlaying?.artist ?? (detail || undefined) };
}
