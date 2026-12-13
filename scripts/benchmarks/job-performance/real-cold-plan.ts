/** Measure planning over frozen reads. Never open a connection or emit personal data. */
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { TraktAdapter, type TraktRecord } from '../../../src/lib/providers/trakt/adapter.server';
import { createColdReplay } from './real-cold-replay';
import { planTraktImport, type GroupedList, type GroupedObservation } from './trakt-grouped-plan';

const replay = await createColdReplay(process.argv[2]);
const census = replay.manifest.historyCensus;
assert(census && (census.verifiedAgainstCompletedStage || census.verification === 'completed-engine-receipt-and-captured-watched-fences'));
const adapter = new TraktAdapter(async (path, init) => {
  const response = await replay.fetch('https://api.trakt.tv' + path, init);
  if (!response.ok) throw new Error('Unsuccessful source response');
  return response.json();
}, 'offline');
async function pages<T>(read: (page: number) => Promise<T[]>, requireEmpty = false) {
  const result: T[] = [];
  for (let page = 1; page <= 10000; page++) {
    const rows = await read(page);
    result.push(...rows);
    if (!rows.length || (!requireEmpty && rows.length < 100)) return result;
  }
  throw new Error('Exceeded source page bound');
}
const observations: GroupedObservation[] = [];
function append(category: GroupedObservation['category'], records: TraktRecord[]) {
  for (const record of records) observations.push({ category, record, sequence: observations.length });
}
const history = await pages(page => adapter.read('history', page), true);
assert.equal(history.length, census.records);
const identities = createHash('sha256');
for (const row of history) identities.update(JSON.stringify([row.id,row.watched_at])+'\n');
assert.equal(identities.digest('hex'), census.identityAndTimeSha256);
append('history', history.sort((a,b) => a.watched_at!.localeCompare(b.watched_at!)));
append('progress', await pages(page => adapter.read('progress', page)));
append('collection', await pages(page => adapter.read('collection', page)));
append('collection', await pages(page => adapter.collectionEpisodesPage(page)));
append('ratings', await pages(page => adapter.read('ratings', page)));
append('watchlist', await pages(page => adapter.read('watchlist', page)));
append('trackingStatus', await pages(page => adapter.droppedShowsPage(page), true));
append('rewatch', await pages(page => adapter.rewatchingShowsPage(page), true));
const lists: GroupedList[] = [];
for (const list of await pages(page => adapter.listsPage(page))) {
  const id = String(list.ids.trakt);
  const items = await pages(page => adapter.listItemsPage(id, page));
  lists.push({ id, entries: items.map((record,rank) => ({record,rank})) });
}
replay.assertNoMisses();
const started = performance.now();
const plan = planTraktImport(observations, lists);
const elapsed = Math.round(performance.now()-started);
assert.equal(plan.references.length, observations.length + lists.reduce((n,list) => n + list.entries.length, 0));
assert.equal(plan.history.length + plan.history.reduce((n,h) => n + h.duplicateReferences.length, 0)
  + plan.deferred.filter(r=>r.observation?.category==='history').length, census.records);
const roots = (kind: 'movie' | 'show') => {
  const groups = plan.groups.filter(g => g.kind === kind);
  const listOnly = groups.filter(g => !g.observations.length);
  return {
    roots: groups.length,
    references: groups.reduce((n,g)=>n+g.references.length,0),
    listOnly: listOnly.length,
    trackingAndLists: groups.filter(g=>g.observations.length && g.references.some(r=>r.list)).length,
    multipleCategories: groups.filter(g=>new Set(g.references.map(r=>r.observation?.category??'list')).size>1).length,
    missingTmdb: groups.filter(g=>!g.ids.tmdb).length,
    ambiguous: groups.filter(g=>g.deferred).length,
  };
};
// Each title belongs to the first group in which it is needed. No change to list publication.
const priority = ['progress','history','collection','ratings','watchlist','trackingStatus','rewatch','list'] as const;
const byNeed = Object.fromEntries(priority.map(key=>[key,{ movies:0, shows:0, seasonTargets:0, episodeTargets:0 }]));
for (const group of plan.groups) {
  const key = priority.find(kind=>group.references.some(r=>(r.observation?.category??'list')===kind));
  assert(key);
  const bucket = byNeed[key];
  if (group.kind==='movie') bucket.movies++;
  else bucket.shows++;
  bucket.seasonTargets+=group.targets.filter(t=>t.kind==='season').length;
  bucket.episodeTargets+=group.targets.filter(t=>t.kind==='episode').length;
}
console.log(JSON.stringify({
  source:'Offline planning only. Verified captured history, other categories and lists from the same frozen manifest. No import or provider latency included.',
  plannedMs:elapsed, observations:observations.length, lists:lists.length, references:plan.references.length,
  playIds:plan.history.length, deferred:plan.deferred.length,
  movies:roots('movie'), shows:roots('show'),
  episodeTargets:plan.metadataTargets.filter(t=>t.kind==='episode').length,
  seasonTargets:plan.metadataTargets.filter(t=>t.kind==='season').length,
  firstNeedInPriorityOrder:byNeed, networkRequests:replay.metrics().networkRequests
},null,2));
