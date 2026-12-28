// The ideas by number, and what each is about.
export type Does = {
  /** To the idea with this number. */
  go: (number: number) => void;
  /** Starts what is heard: the book that is read out, or the song. `whole` on the whole screen. */
  hear: (what: 'book' | 'song' | 'record' | Song, whole?: boolean) => void;
};
export type Song = { id: string; name: string; by: string; art: string; length: number; at?: number };
export type Idea = { number: number; of: string; name: string };
export const ideas: Idea[] = [
  ['Books', 'The shelf'], ['Book', 'Its own page'], ['Audiobook', 'Read and listen as one'],
  ['Comics', 'The run'], ['Comics', 'Every issue'], ['Comic', 'Panel by panel'], ['Comics', 'Reading order'],
  ['Audiobooks', 'Before you sleep'],
  ['Music', 'The crate'], ['Album', 'Its own page'], ['Album', 'On the record'], ['Artist', 'Their page'], ['Song', 'Sing along'], ['Music', 'Radio'],
  ['Games', 'Tonight’s evening'], ['Game', 'Its own page'], ['Game', 'The picture fills in'], ['Games', 'Draw three'],
  ['A story', 'In every form'], ['Song', 'The record and its words'],
].map(([of, name], i) => ({ number: i + 1, of: of!, name: name! }));
