// The stats of a game, in the order they take turns.
import type { GameAnswer } from '#lib/games/pages.js';
import type { Stats } from '#lib/stats/model.js';
import { picturesOf } from '../pictures';
import { many } from '../when';
import { gates, ridge, scores, share, some, years } from './pictures';
import type { Crowd } from './says';

export function ofGame(game: GameAnswer, stats: Stats, crowd: Crowd) {
  const arts = picturesOf(game.card, true), [art] = arts, most = stats.most ?? [], inHours = most.map(({ who, much }) => ({ who, much: Math.round(much / 60) })).filter(({ much }) => much);
  return some([
    gates(game.lengths, game.minutes, art), ridge(game.lengths, most, crowd, art), scores(inHours, crowd, 'hour'),
    share(stats.share, { one: 'hour', says: (minutes) => (minutes < 60 ? many(minutes, 'minute') : many(Math.round(minutes / 60), 'hour')), this: 'This one', all: 'you played' }, art), years(stats.years, arts.slice(0, 1), 'day'),
  ]);
}
