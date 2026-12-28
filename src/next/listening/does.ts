// What can be done with an audiobook, on its own page and on that of its book. No looks in here.
import { clock } from 'coastal';
import type { AudiobookAnswer } from '#lib/audiobooks/model.js';
import type { Act, Group } from '../page/sheet';
import { plays } from '../plays.svelte';
import { listens, partsOf } from './words';

/** The button for it: begins it, goes on, or holds it. */
export const hears = (book: AudiobookAnswer, now?: 'now' | 'held'): Act => ({ icon: now === 'now' ? 'pause' : 'headphones', label: now === 'now' ? 'Pause' : listens(book), onclick: () => (now ? plays.ears?.flip() : plays.listen(book)) });
/** Its chapters as lines. A press begins there, and the one that is on is held or goes on. One chapter alone says nothing. */
export function chaptersOf(book: AudiobookAnswer, can: boolean): Group[] {
  const { ears } = plays, on = ears?.book?.id === book.id ? ears.chapter : undefined;
  return [{ label: 'Chapters', lines: book.chapters.length < 2 ? [] : partsOf(book).map(({ title, at, seconds }, i) => ({ number: i + 1, label: title, value: clock(seconds), plays: i === on ? ears?.heard(book.id) : undefined, disabled: !can, onclick: () => (i === on ? ears?.flip() : plays.listen(book, at)) })) }];
}
