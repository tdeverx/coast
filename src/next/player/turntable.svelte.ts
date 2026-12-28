// The record a song is on and its words, for the player on the whole screen. Read once somebody looks at it, and once for each album.
import { untrack } from 'svelte';
import type { Line } from 'coastal';
import type { AlbumAnswer, MusicAnswer, SongLines } from '#lib/music/pages.js';
import { discsOf } from '#lib/music/pages.js';
import { api } from '#lib/ui/client.js';
import type { Playback } from './playback.svelte';
import { keepLyrics, lyricsKept } from './said';

type Album = Pick<AlbumAnswer, 'id' | 'name' | 'songs'>;

export class Turntable {
  readonly #playback: Playback;
  #album = $state.raw<Album>();
  #words = $state.raw<{ of: string; lines: Line[] }>();
  /** Somebody wants to see the words, on this device. */
  #wanted = $state(lyricsKept());

  constructor(playback: Playback) {
    this.#playback = playback;
    $effect(() => {
      const { engine, whole } = playback, id = engine.player.session?.mediaId;
      // Whoever got a link to what plays has no library to read this from.
      if (!whole || !id || !engine.audioMode || engine.sharedMode) return;
      const going = new AbortController(), read = <Answer>(what: string) => api<Answer>(`music/${what}`, undefined, 'GET', { signal: going.signal });
      untrack(() => {
        // Without either of them it is a record with one song and no words, and it plays on.
        if (this.#words?.of !== id) void read<SongLines>(`${id}/lyrics`).then(({ lines }) => { this.#words = { of: id, lines }; }, () => {});
        if (!this.#album?.songs.some((song) => song.id === id)) void (async () => {
          const one = await read<MusicAnswer>(`${id}/page`), album = one.kind === 'track' ? await read<MusicAnswer>(`${one.album}/page`) : one;
          if (album.kind === 'album') this.#album = { id: album.id, name: album.name, songs: discsOf(album.songs).flatMap(({ songs }) => songs) };
        })().catch(() => {});
      });
      return () => going.abort();
    });
  }

  readonly record = $derived.by(() => {
    const { playing: now, host } = this.#playback;
    if (now?.kind !== 'song') return;
    const songs = this.#album?.songs ?? [], on = songs.findIndex(({ id }) => id === now.id);
    if (on < 0) return { name: now.title, art: now.art, on: 0, tracks: [{ name: now.title, length: now.length || 1 }] };
    /** by hand: where nobody knows how long a song is, three minutes */
    const LONG = 180;
    return { name: this.#album!.name, art: now.art, on, tracks: songs.map(({ name, seconds }) => ({ name, length: seconds || LONG })), onpick: host ? undefined : this.pick };
  });
  /** This song has words. */
  readonly has = $derived.by(() => { const id = this.#playback.playing?.id; return !!id && this.#words?.of === id && this.#words.lines.length > 0; });
  readonly lines = $derived(this.has && this.#wanted ? this.#words!.lines : undefined);
  get wanted() { return this.#wanted; }
  flip = () => { this.#wanted = !this.#wanted; keepLyrics(this.#wanted); };

  /** Another song on the same record: from the queue where it is in there, or else the album from there on. */
  pick = (at: number) => {
    const songs = this.#album?.songs ?? [], song = songs[at], playback = this.#playback;
    if (!song?.here || song.id === playback.playing?.id) return;
    const queued = playback.engine.player.audioQueue.findIndex(({ id }) => id === song.id);
    if (queued >= 0) playback.song(queued); else void playback.songs(songs, at);
  };
}
