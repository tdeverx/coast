import { expect, test } from 'bun:test';
import { galleryAsset, youtubeAsset } from '../src/lib/media/gallery';
import { there } from '../src/next/page/sheet';
import { picturedTop, picturesIn, videosIn } from '../src/next/title/gallery';

const tmdb = (file: string, type: 'primary' | 'backdrop' | 'logo') => galleryAsset(`https://image.tmdb.org/t/p/original/${file}`, type, file, 'TMDB');
const coast = galleryAsset('/api/v1/artwork/a/b/primary', 'primary', 'Far Shore · Poster', 'Coast');
const all = [coast, tmdb('b1.jpg', 'backdrop'), tmdb('p1.jpg', 'primary'), tmdb('b2.jpg', 'backdrop'), tmdb('l1.png', 'logo'), youtubeAsset('abcdefghijk', 'Trailer', 'TMDB')!];

test('each sort of picture stands by itself, and a video is none', () => {
  const { scene, poster, logo } = picturesIn(all);
  expect(scene.map(({ name }) => name)).toEqual(['Image 1', 'Image 2']);
  expect(poster.map(({ name }) => name)).toEqual(['Poster 1', 'Poster 2']);
  expect(scene[0]).toMatchObject({ art: 'https://image.tmdb.org/t/p/w780/b1.jpg', whole: 'https://image.tmdb.org/t/p/original/b1.jpg' });
  expect(logo).toEqual([expect.objectContaining({ name: 'Logo 1', behind: scene[0]!.art })]);
});
test('a book with more than its cover has them like any other title', () => {
  const wide = galleryAsset('/api/v1/artwork/a/b/backdrop', 'backdrop', 'A book · Backdrop', 'Coast');
  expect(picturesIn([coast, wide]).scene).toHaveLength(1);
});
test('a title with only its cover has no row', () => {
  const { scene, poster, logo } = picturesIn([coast]);
  expect([scene, poster, logo]).toEqual([[], [], []]);
  expect(there({ key: 'media', name: 'Media', as: 'pictures', sort: 'scene', pictures: scene, onpick: () => {} })).toBe(false);
  expect(there({ key: 'media', name: 'Media', as: 'pictures', sort: 'scene', clips: { all: videosIn(all), onpick: () => {} }, pictures: scene, onpick: () => {} })).toBe(true);
});
test('what is pressed takes its own place at the top', () => {
  const { scene, poster, logo } = picturesIn(all), top = { id: 'm', name: 'Far Shore', logo: '/own.png', art: ['/own.jpg'], story: 'Long ago', trailer: { src: '/t.mp4' } };
  const wide = picturedTop(top, scene[1]!);
  expect(wide.art).toEqual([scene[1]!.whole, scene[1]!.art, '/own.jpg']);
  expect(wide).toMatchObject({ logo: '/own.png', note: 'Image 2', story: undefined, trailer: undefined });
  expect(picturedTop(top, poster[1]!).cover).toEqual({ art: poster[1]!.whole, as: 'comic' });
  expect(picturedTop(top, logo[0]!)).toMatchObject({ logo: logo[0]!.whole, art: ['/own.jpg'] });
});
test('a video others have opens where it is', () => {
  expect(videosIn(all)).toEqual([{ id: expect.any(String), name: 'Trailer', art: ['https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg'], href: 'https://www.youtube.com/watch?v=abcdefghijk' }]);
});
