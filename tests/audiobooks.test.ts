import { expect, test } from 'bun:test';
import { chapterFrom, chaptersOf, fileAt, gather, sameBook, type SoundFile } from '../src/lib/audiobooks/model';
import { jellyfinAudiobookPage } from '../src/lib/providers/jellyfin/audiobooks.server';
import { heardTo, partsOf } from '../src/next/listening/words';

let made = 0;
const file = (path: string | undefined, more: Partial<SoundFile> = {}): SoundFile => ({ id: `f${++made}`, title: path?.split('/').at(-1)?.replace(/\.\w+$/, '') ?? 'x', path, authors: ['Ada Moss'], seconds: 600, cover: false, chapters: [], ...more });
const names = (files: SoundFile[]) => gather(files).map(({ title, files }) => [title, files.map(({ title }) => title)]);

test('A folder is one book, in the order to hear it', () => {
  expect(names([file('/b/Ada Moss/Low Tide/10 - Home.mp3'), file('/b/Ada Moss/Low Tide/2 - Out.mp3'), file('/b/Ada Moss/Low Tide/1 - In.mp3')])).toEqual([['Low Tide', ['1 - In', '2 - Out', '10 - Home']]]);
  // The numbers in the files go before their names.
  expect(names([file('/b/Low Tide/a.mp3', { number: 2, album: 'Low Tide (Unabridged)' }), file('/b/Low Tide/b.mp3', { number: 1, album: 'Low Tide (Unabridged)' })])).toEqual([['Low Tide', ['b', 'a']]]);
});
test('The discs of a book are parts of it', () => {
  expect(names([file('/b/Low Tide/CD 2/01.mp3', { title: 'c' }), file('/b/Low Tide/CD 1/02.mp3', { title: 'b' }), file('/b/Low Tide/CD 1/01.mp3', { title: 'a' })])).toEqual([['Low Tide', ['a', 'b', 'c']]]);
});
test('Whole books beside each other stay apart', () => {
  expect(names([file('/b/Ada Moss/Low Tide.m4b'), file('/b/Ada Moss/High Tide.m4b')])).toEqual([['Low Tide', ['Low Tide']], ['High Tide', ['High Tide']]]);
  expect(names([file('/b/Ada Moss/x.mp3', { album: 'Low Tide' }), file('/b/Ada Moss/y.mp3', { album: 'High Tide' })]).map(([title]) => title)).toEqual(['Low Tide', 'High Tide']);
  expect(gather([file('/b/Ada Moss/Low Tide 1.mp3', { seconds: 9000 }), file('/b/Ada Moss/Low Tide 2.mp3', { seconds: 9000 })])).toHaveLength(1);
});
test('Without a path the folder Jellyfin names holds it together, and what has no sound is left out', () => {
  expect(gather([file(undefined, { parent: 'one' }), file(undefined, { parent: 'one' }), file(undefined, { parent: 'two' }), file('/b/Low Tide/x.mp3', { seconds: 0 })]).map(({ files }) => files.length)).toEqual([2, 1]);
});
test('One line of time over all files, with the chapters inside them', () => {
  const chapters = chaptersOf([{ title: 'One', seconds: 100, chapters: [] }, { title: 'Two', seconds: 200, chapters: [{ at: 0, title: 'a' }, { at: 50, title: 'b' }, { at: 900, title: 'late' }] }]);
  expect(chapters).toEqual([{ at: 0, title: 'One' }, { at: 100, title: 'a' }, { at: 150, title: 'b' }]);
  const files = [{ at: 0, seconds: 100 }, { at: 100, seconds: 200 }];
  expect([fileAt(files, 0), fileAt(files, 100), fileAt(files, 299), fileAt(files, 400)]).toEqual([{ file: 0, into: 0 }, { file: 1, into: 0 }, { file: 1, into: 199 }, { file: 1, into: 300 }]);
  expect([chapterFrom(chapters, 120, 1), chapterFrom(chapters, 120, -1), chapterFrom(chapters, 101, -1), chapterFrom(chapters, 2, -1), chapterFrom(chapters, 160, 1)]).toEqual([150, 100, 0, 0, undefined]);
  expect(partsOf({ chapters, seconds: 300 }).map(({ seconds }) => seconds)).toEqual([100, 50, 150]);
});
test('Only the same title by the same writer is the same book', () => {
  const tolkien = { title: 'The Hobbit', authors: ['J.R.R. Tolkien'] };
  expect(sameBook({ title: 'Hobbit (Unabridged)', authors: ['John Ronald Reuel Tolkien'] }, tolkien)).toBe(true);
  expect(sameBook({ title: 'the hobbit', authors: ['Tolkien, J. R. R.'] }, tolkien)).toBe(true);
  expect(sameBook({ title: 'The Hobbit', authors: ['Andy Serkis'] }, tolkien)).toBe(false);
  expect(sameBook({ title: 'The Hobbit', authors: [] }, tolkien)).toBe(false);
  expect(sameBook({ title: 'Mistborn: The Well of Ascension', authors: ['B. S.'] }, { title: 'Mistborn', authors: ['B. S.'] })).toBe(false);
  expect(sameBook({ title: '…', authors: ['B. S.'] }, { title: '!', authors: ['B. S.'] })).toBe(false);
});
test('Where someone is, in words', () => {
  const book = { id: 'x', title: 'Low Tide', authors: [], seconds: 7200, at: 3600, finished: false, files: [], chapters: [{ at: 0, title: 'In' }, { at: 3000, title: 'Out' }] };
  expect(heardTo(book)).toBe('Out, 1 hr left to hear');
  expect(heardTo({ ...book, at: 0 })).toBeUndefined();
  expect(heardTo({ ...book, finished: true })).toBe('You heard this one');
});
test('Jellyfin is asked for audiobooks only, page after page', async () => {
  const asked: string[] = [], id = 'a'.repeat(32);
  const page = await jellyfinAudiobookPage(async (path) => { asked.push(path); return { TotalRecordCount: 2, StartIndex: 0, Items: [{ Id: id, Type: 'AudioBook', Name: 'One', Path: '/b/x/1.mp3', Album: 'X', AlbumArtist: 'Ada Moss', Artists: ['Reader'], RunTimeTicks: 36e9, ProviderIds: { ISBN: '9780000000002' }, ImageTags: { Primary: 'p' }, Chapters: [{ StartPositionTicks: 1e7 }] }] }; }, 'me');
  expect(asked[0]).toContain('IncludeItemTypes=AudioBook');
  expect(page.nextOffset).toBe(1);
  expect(page.items[0]).toMatchObject({ id, title: 'One', album: 'X', authors: ['Ada Moss'], seconds: 3600, identifier: '9780000000002', cover: true, chapters: [{ at: 1, title: 'Chapter 1' }] });
});
