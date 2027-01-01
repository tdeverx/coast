// Where playing starts from, whatever was pressed: a card, its menu, the hero. The shell hands it the player. A book or a comic
// opens in Coast's own reader, which the shell lays over everything.
import type { SequenceContext, SequenceSource } from '#lib/media/sequence.js';
import { openReading } from '#lib/reading/client.svelte.js';
import type { MediaView } from '#lib/ui/types.js';
import type { AudiobookAnswer } from '#lib/audiobooks/model.js';
import type { Listening } from './listening/listening.svelte';
import { api } from '#lib/ui/client.js';
import { told } from './notes/told';

export type How = { edition?: string; fromStart?: boolean; /** Where it begins, in seconds, when that is not where someone left off. */ startSeconds?: number; sequence?: SequenceContext; /** What goes on after it: the series or the collection. */ continuationId?: string; /** It is what is on in their own mix. */ mix?: boolean };
/** A song as a page lists it. */
export type Listed = { id: string; name: string; here: boolean };
class Plays {
  /** Set by the player once it is there. */
  with = $state.raw<{ /** Something asked for elsewhere is about to start, like a seat in a party. */ soon?: () => void; /** What plays gets the whole screen. */ full?: () => void; /** What comes after what plays, the nearest first. */ readonly after?: MediaView[]; media: (id: string, how: How) => unknown; sequence: (source: SequenceSource, from?: string) => void | Promise<void>; music: (workId: string, how?: { artist?: boolean; shuffle?: boolean }) => unknown; songs: (list: Listed[], from: number) => void | Promise<void>; /** What plays, or is on hold. */ readonly playing?: { id: string; paused?: boolean }; /** Holds it, or lets it go on. */ flip: () => void }>();
  /** `false` when it doesn't play. */
  media = async (id: string, how: How = {}): Promise<unknown> => (this.with ? this.with.media(id, how) : (told.say({ icon: 'play', title: 'Playing isn’t here yet', line: 'It comes with the player' }), false));
  /** A collection or a list, from where you are in it. */
  sequence = (source: SequenceSource, from?: string) => (this.with ? this.with.sequence(source, from) : told.say({ icon: 'play', title: 'Playing isn’t here yet', line: 'It comes with the player' }));
  /** An album, a track or all of an artist. */
  music = (thing: { kind: string; workId?: string }, shuffle = false) => (!this.with ? this.other() : thing.workId ? this.with.music(thing.workId, { artist: thing.kind === 'artist', shuffle })
    : told.say({ icon: 'play', title: 'This can’t play yet', line: 'Coast is still finding it in your library' }));
  /** What a page lists, one after the other from this one on. The one that plays already is held, or goes on. */
  songs = (list: Listed[], from: number) => (!this.with ? this.other() : this.heard(list[from]?.id) ? this.with.flip() : this.with.songs(list, from));
  /** Whether this song is what plays now, or is on hold. */
  heard = (id?: string): 'now' | 'held' | undefined => { const now = this.with?.playing; return now && now.id === id ? (now.paused ? 'held' : 'now') : undefined; };
  /** A book or a comic, in the reader, where you left it. `false` when it doesn't open. */
  read = async (thing: { workId?: string }): Promise<unknown> => (thing.workId ? openReading(thing.workId).catch((cause) => { told.failed('Opening', cause); return false; })
    : (told.say({ icon: 'book', title: 'This can’t open yet', line: 'Coast is still finding it in your library' }), false));
  /** Any title, by what it is: a show from where you are in it. `false` when it doesn't start. */
  title = async ({ id, kind }: { id: string; kind: string }): Promise<unknown> => {
    if (kind === 'book' || kind === 'comic') return this.read({ workId: id });
    if (kind === 'album' || kind === 'track') return this.music({ kind, workId: id });
    if (kind !== 'show') return this.media(id);
    try {
      const { next } = await api<{ next: MediaView | null }>(`media/${id}/playable`, undefined, 'GET');
      return next ? this.media(next.id, { continuationId: id }) : (told.say({ icon: 'play', title: 'No episode to play yet' }), false);
    } catch (cause) { told.failed('Playing', cause); return false; }
  };
  /** What someone listens to, set by the shell. */
  ears = $state.raw<Listening>();
  /** An audiobook, where you left it or from a second on. */
  listen = (book: AudiobookAnswer, from?: number) => (this.ears ? void this.ears.open(book, from).catch((cause) => told.failed('Listening', cause)) : this.other());
  other = () => told.say({ icon: 'play', title: 'Playing isn’t here yet', line: 'It comes with the player' });
}
export const plays = new Plays();
