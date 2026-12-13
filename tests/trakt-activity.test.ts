import { expect, test } from 'bun:test';
import { TraktAdapter, type TraktActivityCategory } from '../src/lib/providers/trakt/adapter.server';

const fields = {
  history: ['movies.watched_at','episodes.watched_at'],
  collection: ['movies.collected_at','episodes.collected_at'],
  ratings: ['movies.rated_at','shows.rated_at','seasons.rated_at','episodes.rated_at'],
  progress: ['movies.paused_at','episodes.paused_at'],
  watchlist: ['movies.watchlisted_at','shows.watchlisted_at','seasons.watchlisted_at','episodes.watchlisted_at','watchlist.updated_at'],
  lists: ['lists.updated_at','collaborations.updated_at'],
  trackingStatus: ['shows.dropped_at','shows.hidden_at'],
} as const;
function fixture() {
  const value: Record<string,unknown> & { all: string } = { all:'2026-12-11T12:00:00.000Z' };
  let minute = 0;
  for (const path of new Set(Object.values(fields).flat())) {
    const [section,field] = path.split('.');
    const bucket = (value[section] ??= {}) as Record<string,unknown>;
    bucket[field] = new Date(Date.UTC(2026,11,1,0,minute++)).toISOString();
  }
  const adapter = new TraktAdapter(async path => {
    expect(path).toBe('/sync/last_activities');
    return structuredClone(value);
  }, 'fixture');
  return { value, adapter };
}

test('activity fences include every documented stamp for their complete category',async()=>{
  const {value,adapter}=fixture();
  for(const [category,paths] of Object.entries(fields)){
    const expected=paths.map(path=>{const [section,field]=path.split('.');return (value[section] as Record<string,unknown>)[field];});
    expect(await adapter.lastActivity(category as TraktActivityCategory)).toBe(JSON.stringify(expected));
  }
  expect(await adapter.lastActivity()).toBe(value.all);
  expect(await adapter.lastActivity('rewatch')).toBe(value.all);
});

test('unrelated watch activity leaves collection and custom-list fences stable',async()=>{
  const {value,adapter}=fixture();
  const before=new Map<TraktActivityCategory,string>();
  for(const category of [...Object.keys(fields),'rewatch'] as TraktActivityCategory[])before.set(category,await adapter.lastActivity(category));
  value.all='2026-12-11T13:00:00.000Z';
  (value.episodes as Record<string,unknown>).watched_at='2026-12-11T13:00:00.000Z';
  expect(await adapter.lastActivity('history')).not.toBe(before.get('history'));
  expect(await adapter.lastActivity('rewatch')).not.toBe(before.get('rewatch'));
  for(const category of ['collection','ratings','progress','watchlist','lists','trackingStatus'] as const)
    expect(await adapter.lastActivity(category)).toBe(before.get(category)!);
});

test('a change or removal stamp in any part of a category invalidates its fence',async()=>{
  for(const [category,paths] of Object.entries(fields))for(const path of paths){
    const {value,adapter}=fixture(),before=await adapter.lastActivity(category as TraktActivityCategory);
    const [section,field]=path.split('.');
    (value[section] as Record<string,unknown>)[field]='2026-12-11T14:00:00.000Z';
    expect(await adapter.lastActivity(category as TraktActivityCategory)).not.toBe(before);
  }
});

test('any missing, empty or nonstring required stamp uses the conservative global fence',async()=>{
  for(const [category,paths] of Object.entries(fields))for(const path of paths)for(const missing of [undefined,null,3,{},'']){
    const {value,adapter}=fixture();
    const [section,field]=path.split('.');
    (value[section] as Record<string,unknown>)[field]=missing;
    expect(await adapter.lastActivity(category as TraktActivityCategory)).toBe(value.all);
  }
  for(const section of [undefined,null,[],false,'invalid']){
    const {value,adapter}=fixture();value.movies=section;
    expect(await adapter.lastActivity('history')).toBe(value.all);
    expect(await adapter.lastActivity('collection')).toBe(value.all);
  }
});

test('rewatch never guesses a reset fence and malformed global activity fails closed',async()=>{
  const {value,adapter}=fixture();
  value.reset_at='2026-12-11T15:00:00.000Z';
  (value.shows as Record<string,unknown>).reset_at='2026-12-11T15:00:00.000Z';
  expect(await adapter.lastActivity('rewatch')).toBe(value.all);
  const broken=new TraktAdapter(async()=>({all:42,movies:{watched_at:'2026-01-01'}}),'fixture');
  await expect(broken.lastActivity('history')).rejects.toBeDefined();
});

test('one scheduled poll supplies granular stamps and never infers an unchanged category from a fallback', async () => {
  const { value } = fixture();
  let calls = 0;
  const adapter = new TraktAdapter(async () => { calls++; return structuredClone(value); }, 'fixture');
  (value.movies as Record<string,unknown>).rated_at = 'invalid';
  delete value.watchlist;
  const peek = await adapter.activitySnapshot();
  expect(peek('ratings')).toBeUndefined();
  expect(peek('watchlist')).toBeUndefined();
  expect(peek('rewatch')).toBeUndefined();
  expect(peek('history')).toBeDefined();
  expect(peek('lists')).toBeDefined();
  expect(calls).toBe(1);
});

test('history can request the staged page size without changing other Trakt consumers',async()=>{
  const limits:string[]=[];
  const adapter=new TraktAdapter(async path=>{
    limits.push(new URL(path,'https://fixture.invalid').searchParams.get('limit')!);
    return [];
  },'fixture');
  await adapter.read('history',1,250);
  await adapter.read('history');
  await adapter.read('ratings');
  expect(limits).toEqual(['250','100','100']);
});
