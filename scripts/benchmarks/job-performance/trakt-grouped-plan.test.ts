/** Pure inbound planning research: no DB, provider transport or export paths. */
import { expect, test } from 'bun:test';
import { planTraktImport, type GroupedObservation } from './trakt-grouped-plan';
import type { TraktRecord } from '../../../src/lib/providers/trakt/adapter.server';
const movie = (trakt: number, tmdb?: number): TraktRecord => ({ movie: { title: 'Same title', ids: { trakt, ...(tmdb ? { tmdb } : {}) } } });
const episode = (show: number, season: number, number: number, id: number, tmdb?: number): TraktRecord => ({ show: { title: 'Show', ids: { trakt: show, tmdb: show + 1000 } },
  episode: { title: 'Episode', season, number, ids: { trakt: id, ...(tmdb ? { tmdb } : {}) } } });
const observation = (category: GroupedObservation['category'], record: TraktRecord, sequence: number): GroupedObservation => ({ category, record, sequence });
const watch = (record: TraktRecord, id: number, at: string): TraktRecord => ({ ...record, id, watched_at: at });

test('one stable movie root combines categories without discarding raw values, events or sequence', () => {
  const title = movie(1, 101), second = movie(2, 102);
  const input = [observation('ratings', { ...title, rating: 4, rated_at: '2025-01-01T00:00:00Z' }, 5),
    observation('history', watch(title, 11, '2025-01-01T00:00:00Z'), 1), observation('collection', title, 4),
    observation('history', watch(title, 12, '2025-01-02T00:00:00Z'), 3), observation('watchlist', second, 2)];
  const plan = planTraktImport(input);
  expect(plan.groups.map(group => group.key)).toEqual(['movie:tmdb:101', 'movie:tmdb:102']);
  expect(plan.groups[0].observations).toEqual([input[1], input[3], input[2], input[0]]);
  expect(plan.history.map(play => play.playId)).toEqual(['11', '12']);
  expect(plan.metadataTargets.map(target => target.key)).toEqual(['movie:tmdb:101', 'movie:tmdb:102']);
  expect(plan.deferred).toEqual([]); expect(input[0].record.rating).toBe(4);
});

test('stable Trakt and IMDb aliases bridge records without TMDB; names and TVDB hints never merge roots', () => {
  const first: TraktRecord = { movie: { title: 'Same title', ids: { trakt: 1, imdb: 'tt123' } } };
  const bridge: TraktRecord = { movie: { title: 'Renamed', ids: { trakt: 1, tmdb: 99, imdb: 'tt123' } } };
  const plan = planTraktImport([observation('history', watch(first, 1, '2025-01-01Z'), 0), observation('collection', bridge, 1),
    observation('ratings', movie(2), 2), observation('watchlist', { show: { title: 'Show', ids: { trakt: 3, tvdb: 100 } } }, 3),
    observation('collection', { show: { title: 'Show', ids: { trakt: 4, tvdb: 100 } } }, 4)]);
  expect(plan.groups).toHaveLength(4); expect(plan.groups[0].ids).toEqual({ tmdb: '99', trakt: '1', imdb: 'tt123' });
  expect(plan.groups[0].rootRecord.movie?.ids.tmdb).toBe(99);
  expect(plan.groups.map(group => group.key)).toEqual(['movie:tmdb:99', 'movie:trakt:2', 'show:trakt:3', 'show:trakt:4']);
});

test('contradictory aliases and anthology parent IDs defer the entire affected component to the ordinary matcher', () => {
  const one = episode(1, 1, 1, 10, 100), two = { ...episode(1, 1, 2, 11, 101), show: { title: 'Other source', ids: { trakt: 1, tmdb: 9999 } } };
  const plan = planTraktImport([observation('collection', one, 0), observation('history', watch(two, 2, '2025-01-02Z'), 1), observation('ratings', movie(3, 33), 2)]);
  expect(plan.groups).toHaveLength(2); expect(plan.groups[0].deferred).toBe(true);
  expect(plan.groups[0].targets).toEqual([]); expect(plan.deferred).toHaveLength(2);
  expect(plan.deferred.every(item => item.deferredReason === 'conflicting-root-identities')).toBe(true);
  expect(plan.history).toEqual([]); expect(plan.groups[1].deferred).toBe(false);
});

test('movie and show IDs are separate identity domains; missing identities do not merge by title', () => {
  const plan = planTraktImport([observation('collection', movie(1, 2), 0), observation('collection', { show: { title: 'Same title', ids: { trakt: 1, tmdb: 2 } } }, 1),
    observation('ratings', { movie: { title: 'Same title', ids: { trakt: 0 } } }, 2), observation('ratings', { movie: { title: 'Same title', ids: { trakt: 0 } } }, 3)]);
  expect(plan.groups.map(group => group.key)).toEqual(['movie:tmdb:2', 'show:tmdb:2']);
  expect(plan.deferred).toHaveLength(2); expect(plan.deferred.every(item => item.deferredReason === 'missing-root-identity')).toBe(true);
});

test('unique required season and episode metadata targets preserve stable leaf IDs and observed season zero', () => {
  const a = episode(1, 0, 1, 10, 110), b = episode(1, 2, 3, 11, 111);
  const explicit: TraktRecord = { show: b.show, season: { number: 2, ids: { trakt: 12, tmdb: 112 } } };
  const plan = planTraktImport([observation('history', watch(a, 1, '2025-01-01Z'), 0), observation('ratings', b, 1), observation('collection', b, 2),
    observation('ratings', explicit, 3)]);
  const group = plan.groups[0]; expect(group.requiredSeasonNumbers).toEqual([0, 2]); expect(group.episodeReferences).toHaveLength(3);
  expect(group.targets.map(target => target.kind)).toEqual(['show', 'season', 'season', 'episode', 'episode']);
  expect(group.targets.find(target => target.kind === 'season' && target.seasonNumber === 2)).toMatchObject({ ids: { trakt: '12', tmdb: '112' }, implicit: false });
  expect(group.targets.find(target => target.kind === 'episode' && target.episodeNumber === 3)).toMatchObject({ ids: { trakt: '11', tmdb: '111' }, seasonNumber: 2 });
  expect(plan.deferred).toEqual([]);
});

test('negative and nonintegral season placements defer children without inventing append paths', () => {
  const plan = planTraktImport([observation('collection', episode(1, -1, 1, 10), 0), observation('history', watch(episode(1, 1.5, 1, 11), 1, '2025-01-01Z'), 1)]);
  expect(plan.groups[0].requiredSeasonNumbers).toEqual([]); expect(plan.metadataTargets).toHaveLength(1);
  expect(plan.deferred.map(item => item.deferredReason)).toEqual(['conflicting-leaf-identities', 'conflicting-leaf-identities']);
});

test('global dated watch order crosses root groups; only exact remote play duplicates collapse in the optional history plan', () => {
  const a = movie(1, 101), b = movie(2, 102);
  const input = [observation('history', watch(a, 1, '2025-01-03T00:00:00Z'), 0), observation('history', watch(b, 2, '2025-01-01T00:00:00Z'), 1),
    observation('history', watch(a, 3, '2025-01-01T00:00:00Z'), 2), observation('history', watch(a, 1, '2025-01-03T00:00:00+00:00'), 3),
    observation('history', watch(a, 4, '2025-01-01T00:00:00Z'), 4)];
  const plan = planTraktImport(input);
  expect(plan.history.map(play => play.playId)).toEqual(['2', '3', '4', '1']);
  expect(plan.history[3].duplicateReferences).toHaveLength(1);
  expect(plan.groups[0].observations).toHaveLength(4); expect(plan.references).toHaveLength(5);
  expect(plan.groups[0].observations[0]).toBe(input[0]); expect(plan.deferred).toEqual([]);
});

test('a repeated play ID with another title or date is not silently dropped or reassigned', () => {
  const one = watch(movie(1, 101), 1, '2025-01-01Z'), other = watch(movie(2, 102), 1, '2025-01-01Z');
  const plan = planTraktImport([observation('history', one, 0), observation('history', other, 1), observation('history', one, 2)]);
  expect(plan.history).toEqual([]); expect(plan.deferred).toHaveLength(3);
  expect(plan.deferred.every(item => item.deferredReason === 'invalid-history-identity')).toBe(true);
  const changedDate = planTraktImport([observation('history', one, 0), observation('history', { ...one, watched_at: '2025-01-02Z' }, 1)]);
  expect(changedDate.history).toEqual([]); expect(changedDate.deferred).toHaveLength(2);
});

test('contradictory episode IDs or placement stay deferred rather than sharing a metadata target', () => {
  const one = episode(1, 1, 1, 10, 110), conflict = episode(1, 1, 1, 10, 999), reparent = episode(1, 2, 1, 10, 110);
  const samePosition = episode(1, 1, 1, 99, 999);
  for (const other of [conflict, reparent, samePosition]) {
    const plan = planTraktImport([observation('collection', one, 0), observation('ratings', other, 1)]);
    expect(plan.deferred).toHaveLength(2); expect(plan.deferred.every(item => item.deferredReason === 'conflicting-leaf-identities')).toBe(true);
    expect(plan.metadataTargets.some(target => target.kind === 'episode')).toBe(false);
  }
});

test('ratings, progress, collection timestamps and duplicates remain observations, never unproven last-wins state', () => {
  const title = movie(1, 101);
  const input = [observation('ratings', { ...title, rating: 1, rated_at: '2025-02-01Z' }, 0), observation('ratings', { ...title, rating: 10, rated_at: '2025-01-01Z' }, 1),
    observation('collection', { ...title, collected_at: '2025-01-01Z' }, 2), observation('collection', { ...title, collected_at: '2025-01-01Z' }, 3),
    observation('progress', { ...title, progress: 60, paused_at: '2025-01-01Z' }, 4)];
  const plan = planTraktImport(input); expect(plan.groups[0].observations).toEqual(input); expect(plan.references).toHaveLength(5);
});

test('list ranks and repeated references remain list-wide with an unresolved barrier, not title-local replacement', () => {
  const a = movie(1, 101), b = episode(2, 1, 1, 20, 120), missing: TraktRecord = { movie: { title: 'Unknown', ids: { trakt: 0 } } };
  const plan = planTraktImport([observation('collection', a, 0)], [{ id: 'first', entries: [{ rank: 3, record: a }, { rank: 1, record: b }, { rank: 2, record: a }] },
    { id: 'second', entries: [{ rank: 1, record: missing }, { rank: 2, record: b }] }]);
  expect(plan.lists[0]).toMatchObject({ unresolved: false, reconcile: 'atomic-after-all-members' });
  expect(plan.lists[0].readyForReconcile).toBe(false);
  expect(plan.lists[0].requiredReferenceIndexes).toHaveLength(3);
  expect(plan.lists[0].members.map(member => member.list?.rank)).toEqual([1, 2, 3]);
  expect(plan.lists[0].members.map(member => member.rootKey)).toEqual(['show:tmdb:1002', 'movie:tmdb:101', 'movie:tmdb:101']);
  expect(plan.lists[1].unresolved).toBe(true); expect(plan.lists[1].members).toHaveLength(2);
  expect(plan.groups[1].requiredSeasonNumbers).toEqual([1]);
});

test('a large show groups metadata without losing per-watch chronology or required season boundaries', () => {
  const input = Array.from({ length: 1200 }, (_, index) => observation('history', watch(episode(1, Math.floor(index / 100), index % 100 + 1, 10000 + index, 20000 + index), 30000 + index,
    new Date(Date.UTC(2024, 0, 1, 0, index)).toISOString()), index));
  const plan = planTraktImport(input);
  expect(plan.groups).toHaveLength(1); expect(plan.history).toHaveLength(1200); expect(plan.groups[0].requiredSeasonNumbers).toHaveLength(12);
  expect(plan.metadataTargets.filter(target => target.kind === 'episode')).toHaveLength(1200);
  expect(plan.history.map(play => play.playId)).toEqual(input.map(item => String(item.record.id)));
});
