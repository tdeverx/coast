// Where playing starts from, whatever was pressed: a card, its menu, the hero. The player itself comes with its own step,
// and until then this says so in place of doing nothing.
import type { SequenceContext, SequenceSource } from '#lib/media/sequence.js';
import { told } from './notes/told';

export type How = { edition?: string; fromStart?: boolean; sequence?: SequenceContext; /** What goes on after it: the series or the collection. */ continuationId?: string };
class Plays {
  /** Set by the player once it is there. */
  with = $state.raw<{ media: (id: string, how: How) => void | Promise<void>; sequence: (source: SequenceSource, from?: string) => void | Promise<void> }>();
  media = (id: string, how: How = {}) => (this.with ? this.with.media(id, how) : told.say({ icon: 'play', title: 'Playing isn’t here yet', line: 'It comes with the player' }));
  /** A collection or a list, from where you are in it. */
  sequence = (source: SequenceSource, from?: string) => (this.with ? this.with.sequence(source, from) : told.say({ icon: 'play', title: 'Playing isn’t here yet', line: 'It comes with the player' }));
  /** Music, a book or a comic. Those open with the player and the reader. */
  other = (reads = false) => told.say({ icon: reads ? 'book' : 'play', title: reads ? 'Reading isn’t here yet' : 'Playing isn’t here yet', line: reads ? 'It comes with the reader' : 'It comes with the player' });
}
export const plays = new Plays();
