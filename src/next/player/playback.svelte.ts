// What is playing, for the small player, the one on the whole screen and the first row in the hub. It stands on the engine the
// classic player stands on, so resuming, progress, watch history and parties are the same code. Make it while a component is
// being made, once, and hand `reel` the elements.
import { untrack } from 'svelte';
import { page } from '$app/state';
import { Hands, type Chapter, type Featured, type NoteContent, type Playing } from 'coastal';
import { advanceMusic, playMedia, playMusic, playMusicArtist, playMusicQueue } from '#lib/playback/client.svelte.js';
import { createPlaybackEngine } from '#lib/playback/engine.svelte.js';
import { videoAutoplayReached } from '#lib/playback/listening.js';
import type { Wording } from 'coastal';
import { keepLook, keptLook, SAMPLE } from './said';
import { sequencePath, type SequenceSource } from '#lib/media/sequence.js';
import { api, change, refreshAfterChange } from '#lib/ui/client.js';
import type { MediaView, PlaybackView } from '#lib/ui/types.js';
import { Subtitles } from '../card/asks/subtitles.svelte';
import { told } from '../notes/told';
import { minute } from '../card/facts.svelte';
import { ends, steady } from '../when';
import { largeOf } from '../pictures';
import { upNextOf } from '../titles';
import type { How } from '../plays.svelte';
import { Queue } from './queued.svelte';
import { Turntable } from './turntable.svelte';
import { placeOf } from '../title/pages';

/** Seconds before the end when the next one is offered. */
const NEXT = 45;
/** by hand: milliseconds between one thing and the next in which nothing plays and nothing loads yet */
const BETWEEN = 500;

export class Playback {
  readonly engine = createPlaybackEngine({ keys: false, rests: () => {
    const { session, audioIndex, audioQueue } = this.engine.player, is = this.rests() && audioIndex + 1 < audioQueue.length;
    if (is) this.#rested = session?.id;
    return is;
  } });
  /** Whoever sleeps says here that nothing comes after what plays now, see `Sleep`. */
  rests: () => boolean = $state.raw(() => false);
  /** The song that stayed at its end for that. */
  #rested = $state<string>();
  /** The movie or episode whoever sleeps let end. Nothing comes after it by itself, also once the timer is over. */
  #slept = $state<string>();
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
  /** What comes one after the other: these songs, or these movies and episodes. */
  readonly queue: Queue;
  readonly between = BETWEEN;
  /** What a shared link knows of what it plays, as its player is told nothing of the title: a picture, and who has the controls when that is not you. */
  given = $state.raw<{ art?: string; host?: string }>();
  /** Someone writes in the chat, so the controls keep still. */
  writes = $state(false);
  stands = $state(0);
  /** Asked to stay with the credits of this one. */
  #stays = $state<string>();
  /** Told that this one is over, and heard. */
  #heard = $state<string>();
  /** Where its credits were first seen, which is later than where they begin for whoever jumps into them. */
  #credits = $state.raw<{ id: string; at: number }>();
  /** How subtitles look, on this device. */
  #look = $state.raw<Wording>(keptLook());
  get look() { return this.#look; }
  set look(to) { this.#look = to; keepLook(to); }
  /** The subtitles of what plays, and what more can be found. */
  readonly subs = new Subtitles({
    id: () => this.engine.player.session?.mediaId, edition: () => ({}),
    now: {
      path: () => { const id = this.engine.player.session?.id; return id && `playback/${id}/subtitles`; },
      index: () => this.engine.subtitle, choose: (index) => { this.engine.subtitle = index; this.engine.applySubtitles(); }, added: (added) => this.engine.subtitleAdded(added),
    },
    said: (text, wrong) => (wrong ? told.failed('Those subtitles', new Error(text)) : told.say({ icon: 'subtitles', title: 'Subtitles added', line: this.#now?.title })),
  });
  /** Its subtitles stand in the side: which there are and how they look, or one page further looking for more. What plays shows what it does. */
  tells = $state<'which' | 'find'>();
  /** The record a song is on, and its words. */
  readonly turntable: Turntable;
  /** Already gone on from this one, so the end does not do it twice. */
  #went = '';

  constructor() {
    this.turntable = new Turntable(this);
    this.queue = new Queue(this);
    // The end of one goes on to the next, when that is how this person has it.
    $effect(() => {
      const { engine } = this, session = engine.player.session;
      if (!session || engine.audioMode || engine.sharedMode || engine.partyRoom) return;
      const { next } = this, ended = this.#over;
      if (!next?.available || !this.#goes || this.#went === session.id) return;
      // With its credits known it goes on that long after they began. Without them, or with nobody at the whole screen to say no, at its end.
      if (ended ? !(engine.saved || engine.saving) : !this.#credits || engine.player.paused || engine.current < this.#until) return;
      this.#went = session.id;
      void untrack(() => this.#on(next));
    });
    $effect(() => {
      const { outro, player } = this.engine, id = player.session?.id, at = this.engine.current;
      untrack(() => { if (!outro || !id || !this.whole) this.#credits = undefined; else if (this.#credits?.id !== id || at < this.#credits.at) this.#credits = { id, at: Math.max(outro.start, at) }; });
    });
    // When a film is over: later for as long as it is on hold.
    $effect(() => {
      const { engine } = this, left = engine.audioMode || this.#over ? 0 : (engine.duration || engine.player.session?.durationSeconds || 0) - engine.current;
      if (engine.player.paused) void minute();
      untrack(() => { this.#ends = left > 0 ? steady(this.#ends, Date.now() + left * 1000) : undefined; });
    });
    $effect(() => { if (this.#now) this.#last = this.#now; });
    // The party went somewhere: that is where it is now.
    $effect(() => { void this.engine.partyRoom?.updatedAt; untrack(() => { if (this.#aim !== undefined && !this.#waits) this.#aim = undefined; }); });
    // Nothing comes after this one. As its credits begin it goes on in the small player, so there is a page to find something else on. Once for each, so who opens it again keeps it. When it is over it stops.
    $effect(() => {
      const { engine } = this, id = engine.player.session?.id;
      if (!id || engine.audioMode || engine.partyRoom || engine.sharedMode || engine.nextBusy || engine.nextError || this.next) return;
      if (this.#over) { if (!engine.saving) untrack(this.stop); }
      else if (engine.outro && this.whole && this.#left !== id) { this.#left = id; untrack(this.leave); }
    });
    $effect(() => { if (!this.whole || this.engine.audioMode) this.tells = undefined; });
    // Whoever asks for the whole screen, there is something on it.
    $effect.pre(() => { if (this.whole) this.there = true; });
    // Nothing plays any more: the whole screen is given back. From one song or episode to the next there is nothing for a moment, and that is not the end of it.
    $effect(() => {
      const { active, player } = this.engine;
      if (active) return;
      if (player.loading) return;
      const none = setTimeout(() => (this.whole = false), BETWEEN);
      return () => clearTimeout(none);
    });
    // What was asked for elsewhere and starts by itself, like a seat in a party, is seen like anything someone started.
    $effect(() => { if (this.engine.active && this.#due) { this.#due = false; untrack(this.#seen); } });
  }

  /** Who has the controls, when that is someone else. */
  readonly host = $derived.by(() => {
    const room = this.engine.partyRoom;
    return this.engine.followingHost ? room?.participants.find(({ userId }) => userId === room.hostId)?.username ?? 'The host' : this.engine.sharedMode ? this.given?.host : undefined;
  });
  /** In a party: where it was just sent to, until the others have been told. Presses on skip add up from here. */
  #aim: number | undefined = $state();
  #telling: ReturnType<typeof setTimeout> | undefined;
  /** Still collecting presses. */
  #waits = false;
  /** The moment what plays is over. */
  #ends = $state<number>();
  /** The same, as it is said. Nothing for a song. */
  get over() { return this.#ends; }
  readonly #now = $derived.by((): Playing | undefined => {
    const { engine } = this, session = engine.player.session;
    if (!session || !engine.active) return;
    const song = engine.audioMode, length = engine.duration || session.durationSeconds || 0;
    return {
      id: session.mediaId, kind: song ? 'song' : 'film', ...namesOf(session), art: session.artwork ?? (engine.sharedMode ? this.given?.art : undefined) ?? '',
      wide: song ? undefined : (engine.sharedMode ? this.given?.art : undefined) ?? session.backdrop ?? undefined,
      paused: engine.player.paused, loading: engine.player.loading || !!engine.switchingVideo, wrong: engine.error || undefined,
      at: Math.min(this.#aim ?? engine.current, length), length, ends: this.#ends ? `Over ${ends((this.#ends - Date.now()) / 60_000)}` : undefined,
      chapters: chaptersOf(session.chapters), segments: session.segments,
    };
  });
  get playing() { return this.#now; }
  /** The last thing that played, which stays drawn while its picture leaves. */
  #last = $state.raw<Playing>();
  get last(): Playing | undefined { return this.#now ?? this.#last; }
  /** What the small player shows. Between one and the next, while that already has the screen, the last one stays there. */
  readonly small = $derived.by((): Playing | undefined => this.#now ?? (this.upNext && this.#last && { ...this.#last, loading: true }));
  /** What is being said right now. */
  readonly words = $derived(this.engine.captions.map((cue) => cue.text.replace(/<[^>]+>/g, '')).join('\n') || undefined);
  /** What stands where it says it. While someone sets how that looks there is always something to see, also where nobody talks. */
  readonly shows = $derived(this.words ?? (this.tells && this.engine.subtitle !== -1 ? SAMPLE : undefined));
  /** The next one in the queue once someone has put that in an order of their own, else what Coast says is next. */
  readonly next = $derived.by((): MediaView | undefined => (this.engine.audioMode ? undefined : this.queue.own ? this.queue.next : this.engine.next ?? undefined));

  /** What comes after what plays, or the one thing that is next. */
  readonly after = $derived.by((): MediaView[] => (this.engine.audioMode ? [] : this.queue.after.length ? this.queue.after : this.next ? [this.next] : []));

  /** It has come to its end. */
  readonly #over = $derived(this.engine.player.role === 'postplay');
  /** What plays came to its end, and nothing came after it. */
  get ended() { const id = this.engine.player.session?.id; return this.#over || (!!id && this.#rested === id); }
  /** Whoever slept until that end has it, and what is over stays over. */
  slept = () => { this.#slept = this.engine.player.session?.id; };
  /** The next one starts by itself, when that is how this person has it and enough of this one was seen. */
  readonly #goes = $derived.by(() => {
    const { engine, next } = this, session = engine.player.session;
    if (!session || !next?.available || next.playbackPending || engine.partyRoom || engine.sharedMode || this.#stays === session.id || this.#slept === session.id || this.rests() || !(page.data.user?.settings?.autoplayNext ?? true)) return false;
    const length = session.durationSeconds ?? engine.duration, { credits } = engine;
    return videoAutoplayReached(Math.max(engine.current, credits.reason === 'terminal' ? credits.autoplayAt : length), length, engine.playedSeconds, credits);
  });
  /** Where in this one that is, in seconds. */
  readonly #until = $derived.by(() => { const length = this.#now?.length ?? 0; return this.#credits ? Math.min(length, this.#credits.at + (page.data.user?.settings?.autoplayCountdownSeconds ?? 15)) : length; });

  /** The next one can be offered now, and someone is looking who may say yes to it. */
  readonly #offers = $derived.by(() => {
    const now = this.#now, session = this.engine.player.session;
    if (!this.whole || !now || !session || now.kind === 'song' || this.host || !this.next?.available || this.#stays === session.id) return false;
    return this.#over || !!this.engine.outro || now.length - now.at <= NEXT;
  });
  /** Which one went back to the small player at its credits. */
  #left = $state<string>();
  /** Going on to it, until that plays. What was shown of it stays meanwhile. */
  #going = $state.raw<{ from: string; to: Featured }>();
  /**
   * What comes next, once this one has nothing more to tell: at its credits, or when it is over. It then has the whole screen.
   * For one nobody marked the credits of it is only a note before that, see `offer`, and one that then starts by itself just starts.
   */
  readonly upNext = $derived.by((): Featured | undefined => {
    const now = this.#now ?? this.#last, next = this.next;
    if (this.#going && this.#going.from === now?.id && this.whole) return this.#going.to;
    // In a party it stays a note: the others are still at the credits, and the chat is over the film.
    if (this.engine.partyRoom || this.engine.sharedMode || !this.#offers || !next || !now || !(this.engine.outro || (this.#over && (!this.#goes || this.engine.credits.reason === 'terminal')))) return;
    return upNextOf(next, this.#goes && !this.#over ? this.#until - now.at : undefined);
  });

  /** Its credits are what the small player is there for now, so it stays in sight. */
  readonly rolls = $derived(!!this.upNext || (!this.whole && !!this.#left && this.#left === this.engine.player.session?.id));

  /** Near the end of an episode, the next one, and once it is over what can be done then. Only on the whole screen, where someone is looking. */
  readonly offer = $derived.by((): NoteContent[] => {
    const now = this.#now, next = this.next, session = this.engine.player.session;
    if (!this.whole || !now || !session || now.kind === 'song' || this.host) return [];
    const ready = !!next?.available, stays = this.#stays === session.id;
    if (this.#over && (!ready || stays)) return this.#ending(now, session.id);
    if (!next || !this.#offers || this.upNext) return [];
    const left = this.#until - now.at;
    return [{ id: `next-${next.id}`, title: next.kind === 'episode' ? 'Next episode' : 'Up next', line: [placeOf(next, true), next.title].filter(Boolean).join('  '), art: largeOf(next.backdrop ?? next.poster), left: this.#goes && !this.#over ? Math.max(0, left) : undefined,
      actions: [{ text: 'Play now', icon: 'play', tone: 'success', run: this.skip }, { text: 'Stay', icon: 'close', run: this.stay }] }];
  });

  /** It is over and nothing starts by itself. It waits, for as long as someone likes. */
  #ending(now: Playing, id: string): NoteContent[] {
    const { engine, next } = this;
    if (this.#heard === id || engine.partyRoom || engine.sharedMode || engine.saving || engine.nextBusy) return [];
    const again = { text: 'Play again', icon: 'replay' as const, run: this.flip };
    return [{ id: `over-${id}`, title: now.title, line: next && !next.available ? `${next.title} is next, but it isn’t here to play` : engine.saved ? 'Watched' : now.line, art: now.art,
      actions: next?.available ? [{ text: 'Next', icon: 'skip', tone: 'success', run: this.skip }, again] : [again, { text: 'Done', icon: 'check', run: this.stop }] }];
  }

  flip = () => {
    const { engine } = this, session = engine.player.session;
    // At its end it starts over, as a new time through.
    if (session && engine.player.role === 'postplay' && !engine.audioMode) return void this.media(session.mediaId, { fromStart: true, sequence: session.sequence });
    // A song that stayed at its end goes on to the next.
    if (session && this.#rested === session.id) return this.skip();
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
      // by hand: the party has answered by then
      this.#telling = setTimeout(() => { this.#aim = undefined; }, 1500);
      // by hand: a quarter of a second, as said above
    }, 250);
  };
  /** On to the next: the next song, or the next episode. */
  skip = () => {
    if (this.engine.audioMode) return void advanceMusic().catch((cause) => told.failed('Playing', cause));
    const next = this.next;
    if (next) void this.#on(next);
  };
  /** On to that one. Where it had the screen already, it keeps it until it plays, or until that went wrong. */
  #on = async (next: MediaView) => {
    const to = this.upNext, from = this.#now?.id, going = to && from ? { from, to: { ...to, note: undefined } } : undefined;
    this.#going = going;
    try { await this.engine.playContinuation(next); } finally { if (this.#going === going && this.last?.id === from) this.#going = undefined; }
  };
  /** Back to its start, or right at the start to the one before. */
  back = () => {
    if (this.engine.audioMode && this.engine.current <= 5 && this.engine.player.audioIndex > 0) return void advanceMusic(-1).catch((cause) => told.failed('Playing', cause));
    this.engine.seek(0);
  };
  stay = () => { const id = this.engine.player.session?.id; this.#stays = id; if (this.#over) this.#heard = id; };
  /** That song in the queue. */
  song = (at: number) => { this.engine.player.audioIndex = at - 1; void advanceMusic().catch((cause) => told.failed('Playing', cause)); };
  stop = () => { this.fresh = true; this.whole = false; void this.engine.close(); };
  full = () => { if (this.upNext) this.stay(); this.fresh = false; this.whole = true; };
  leave = () => { this.fresh = false; this.whole = false; };

  /** In the hub it is the first thing going on. */
  get row(): NoteContent[] {
    const now = this.#now;
    return now ? [{ id: `playing-${now.id}`, title: now.title, line: now.line ?? 'Playing', art: now.art, done: now.length ? now.at / now.length : 0, actions: [
      { text: now.paused ? 'Play' : 'Pause', icon: now.paused ? 'play' : 'pause', run: this.flip }, { text: 'Stop', icon: 'exit', run: this.stop }] }] : [];
  }

  // Starting something, from a card, a menu or a page.
  /** Says whether it plays. */
  media = async (id: string, how: How = {}) => { try { await this.#film(id, how); return true; } catch (cause) { told.failed('Playing', cause); return false; } };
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
  /** These songs one after the other, from one of them on. */
  songs = async (list: { id: string; name: string; here: boolean }[], from: number) => {
    try { await playMusicQueue({ items: list.map(({ id, name, here }) => ({ id, title: name, availability: here ? 'available' : 'unavailable' })), continueId: null }, false, from); this.#seen(); } catch (cause) { told.failed('Playing', cause); }
  };
  /** An album, a track or all of an artist. `false` when it doesn't play. */
  music = async (workId: string, how: { artist?: boolean; shuffle?: boolean } = {}) => {
    try { await (how.artist ? playMusicArtist(workId, how.shuffle) : playMusic(workId, false, how.shuffle)); this.#seen(); } catch (cause) { told.failed('Playing', cause); return false; }
  };
}

/** Where each part begins. The server only says where; they have no names. */
const chaptersOf = (chapters?: { start: number }[]): Chapter[] | undefined => (chapters?.length ? chapters.map(({ start }, at) => ({ at: start, title: `Chapter ${at + 1}` })) : undefined);
/** An episode goes by its series, with where it is in it. A song by who plays it. */
function namesOf({ title, detail, nowPlaying }: PlaybackView): Pick<Playing, 'title' | 'line'> {
  if (nowPlaying?.seriesTitle) return { title: nowPlaying.seriesTitle, line: [nowPlaying.episodeCode, title].filter(Boolean).join('  ') };
  return { title, line: nowPlaying?.artist ?? (detail || undefined) };
}
