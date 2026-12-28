// What the pages say of an audiobook. Nothing is asked from here, and nothing is a look.
import type { Featured } from 'coastal';
import type { AudiobookAnswer, Chapter } from '#lib/audiobooks/model.js';
import { long } from '../card/badges';

const minutes = (seconds: number) => long(Math.max(1, Math.round(seconds / 60)));
export const hearing = ({ seconds }: Pick<AudiobookAnswer, 'seconds'>) => `${minutes(seconds)} to hear`;
export const begunIn = ({ at, finished }: Pick<AudiobookAnswer, 'at' | 'finished'>) => at > 0 && !finished;
/** What the button says that begins it, or goes on. */
export const listens = (book: AudiobookAnswer) => (book.finished ? 'Listen again' : begunIn(book) ? 'Listen on' : 'Listen');
/** Where someone is in it, in words. */
export function heardTo(book: AudiobookAnswer): string | undefined {
  if (book.finished) return 'You heard this one';
  if (!begunIn(book)) return;
  const chapter = book.chapters.length > 1 ? book.chapters.findLast(({ at }) => at <= book.at)?.title : undefined;
  return [chapter, `${minutes(book.seconds - book.at)} left to hear`].filter(Boolean).join(', ');
}
/** Each chapter with how long it is. */
export const partsOf = ({ chapters, seconds }: Pick<AudiobookAnswer, 'chapters' | 'seconds'>): (Chapter & { seconds: number })[] => chapters.map((one, i) => ({ ...one, seconds: (chapters[i + 1]?.at ?? seconds) - one.at }));
export const audiobookHero = (book: AudiobookAnswer): Featured => ({
  id: book.id, name: book.title, cover: book.art ? { art: book.art, as: 'book' } : undefined, path: book.authors.join(', ') || undefined,
  facts: [book.year ? String(book.year) : '', hearing(book)].filter(Boolean), note: heardTo(book),
});
