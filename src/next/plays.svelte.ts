// Where playing starts from, whatever was pressed: a card, its menu, the hero. The shell hands it the player. Reading comes
// with the reader, and until then this says so in place of doing nothing.
import type { SequenceContext, SequenceSource } from '#lib/media/sequence.js';
import { told } from './notes/told';

export type How = { edition?: string; fromStart?: boolean; sequence?: SequenceContext; /** What goes on after it: the series or the collection. */ continuationId?: string };
class Plays {
  /** Set by the player once it is there. */
  with = $state.raw<{ media: (id: string, how: How) => void | Promise<void>; sequence: (source: SequenceSource, from?: string) => void | Promise<void>; music: (workId: string, how?: { artist?: boolean; shuffle?: boolean }) => void | Promise<void> }>();
  media = (id: string, how: How = {}) => (this.with ? this.with.media(id, how) : told.say({ icon: 'play', title: 'Playing isn’t here yet', line: 'It comes with the player' }));
  /** A collection or a list, from where you are in it. */
  sequence = (source: SequenceSource, from?: string) => (this.with ? this.with.sequence(source, from) : told.say({ icon: 'play', title: 'Playing isn’t here yet', line: 'It comes with the player' }));
  /** An album, a track or all of an artist. */
  music = (thing: { kind: string; workId?: string }, shuffle = false) => (!this.with ? this.other() : thing.workId ? this.with.music(thing.workId, { artist: thing.kind === 'artist', shuffle })
    : told.say({ icon: 'play', title: 'This can’t play yet', line: 'Coast is still finding it in your library' }));
  /** A book or a comic. Those open with the reader. */
  other = (reads = false) => told.say({ icon: reads ? 'book' : 'play', title: reads ? 'Reading isn’t here yet' : 'Playing isn’t here yet', line: reads ? 'It comes with the reader' : 'It comes with the player' });
}
export const plays = new Plays();
