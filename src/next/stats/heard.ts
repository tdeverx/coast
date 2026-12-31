// The stats of an album, in the order they take turns.
import type { AlbumAnswer } from '#lib/music/pages.js';
import type { Stats } from '#lib/stats/model.js';
import { cardOf, picturesOf } from '../pictures';
import { many } from '../when';
import { dots, flows, scores, share, some, songs, years } from './pictures';
import type { Crowd } from './says';

export function ofAlbum(one: AlbumAnswer, stats: Stats, crowd: Crowd) {
  const art = picturesOf(one.item, false)[0], maker = one.by[0]?.name;
  // The same song can be on it twice, and was then played as often as that song was.
  const tunes = songs(one.songs.map(({ name, seconds, plays }) => ({ name, seconds: seconds ?? 0, plays })), art);
  return some([
    ...tunes, dots(one.plays, art), flows((stats.after ?? []).map((next) => ({ ...next, art: next.art && cardOf(next.art) })), art), scores(stats.most ?? [], crowd, 'play'),
    maker ? share(stats.share, { one: 'play', says: (much) => many(much, 'play'), this: 'This one', all: `of ${maker}` }, art) : undefined, years(stats.years, art ? [art] : [], 'play'),
  ]);
}
