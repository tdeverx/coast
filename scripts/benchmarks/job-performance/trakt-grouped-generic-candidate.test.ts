/** Pure controls only. These do not prove real PostgreSQL lock behavior. */
import { expect, test } from 'bun:test';
import ts from 'typescript';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { applyGroupedGenericTransform, aliasBinderSource, seasonPublisherSource } from './trakt-grouped-generic-candidate';
const repo = resolve(import.meta.dir,'../../..');
const queryTag = Object.assign((strings: TemplateStringsArray, ...values: unknown[]) => ({ strings: [...strings], values }), { join: (values: unknown[]) => values });
function compile(source: string, name: string, dependencies: Record<string, unknown>) {
  const javascript = new Bun.Transpiler({loader:'ts'}).transformSync(source).replaceAll('export ', '');
  return new Function(...Object.keys(dependencies), javascript+';return '+name)(...Object.values(dependencies));
}
function chain(result: () => unknown) {
  const query: Record<string, unknown> = {};
  for (const name of ['from','innerJoin','where','limit','values','onConflictDoNothing','returning']) query[name] = () => query;
  query.then = (resolve: (value: unknown) => void) => Promise.resolve(result()).then(resolve);
  return query;
}
class Conflict extends Error {}
const common = { sql: queryTag, eq: (...values: unknown[]) => values, and: (...values: unknown[]) => values,
  media: {id:'media.id',kind:'media.kind',catalogueExcluded:'media.excluded'}, externalIds: {mediaId:'external.media',provider:'external.provider',mediaKind:'external.kind',externalId:'external.id'},
  metadataSnapshots: {mediaId:'snapshot.media',provider:'snapshot.provider',raw:'snapshot.raw'}, seasons: {mediaId:'season.media',showId:'season.show',seasonNumber:'season.number'},
  isAnthologyRoot: (id: string) => id, CatalogueIdentityConflict: Conflict };

function aliasHarness({ proof = true, owner, inserted = true, raced, canonical = ['42'] }: {proof?:boolean;owner?:string;inserted?:boolean;raced?:string;canonical?:string[]} = {}) {
  const saved = {id:'canonical',kind:'movie'}, calls = {reads:0,locks:0,inserts:0};
  const tx = { execute: async () => {calls.locks++;return [];}, select: () => { const ordinal=calls.reads++; return chain(() => ordinal===0 ? proof ? [{saved}] : [] : ordinal===1 ? owner ? [{id:owner}] : [] : raced ? [{id:raced}] : []); },
    insert: () => {calls.inserts++;return chain(()=>inserted ? [{id:saved.id}] : []);} };
  const db = { select: () => chain(()=>canonical.map(id=>({id}))), transaction: (work: (tx: unknown) => unknown) => work(tx) };
  return {calls,saved,bind:compile(aliasBinderSource,'groupedBindTraktAliasOnly',{...common,getDb:()=>db,traktEntry:(record:{movie:unknown})=>({kind:'movie',item:record.movie})})};
}
const movie = {movie:{title:'Movie',ids:{trakt:7,tmdb:42}}};
test('alias-only publication validates owner and emits no generic snapshot write', async () => {
  const f=aliasHarness(); expect(await f.bind(movie,f.saved)).toBe(f.saved); expect(f.calls).toEqual({reads:2,locks:2,inserts:1});
  const existing=aliasHarness({owner:'canonical'}); expect(await existing.bind(movie,existing.saved)).toBe(existing.saved);expect(existing.calls.inserts).toBe(0);
  expect(aliasBinderSource).not.toContain('ingestMetadata('); expect(aliasBinderSource).toContain('keys = [');expect(aliasBinderSource).toContain('].sort()');
  expect(aliasBinderSource).toContain('order by lock_keys.ordinal');
  for(const required of ['catalogueExcluded,false','snapshot','source.external_id','other.external_id<>','season.show_id=e.show_id','tmdb:anthology'])
    expect(aliasBinderSource.toLowerCase()).toContain(required.toLowerCase());
});
test('alias collisions, missing/excluded canonical proof and invalid typed IDs cannot bind a stale UUID', async () => {
  for(const options of [{owner:'other'},{proof:false},{canonical:[]},{canonical:['42','43']},{inserted:false,raced:'other'}]) {
    const f=aliasHarness(options);await expect(f.bind(movie,f.saved)).rejects.toBeInstanceOf(Conflict);
    if('owner' in options||options.proof===false||options.canonical)expect(f.calls.inserts).toBe(0);
  }
  const f=aliasHarness();await expect(f.bind({movie:{ids:{trakt:0,tmdb:42}}},f.saved)).rejects.toBeInstanceOf(Conflict);
  await expect(f.bind({movie:{ids:{trakt:7,tmdb:99}}},f.saved)).rejects.toBeInstanceOf(Conflict);expect(f.calls.inserts).toBe(0);
});

function seasonHarness() {
  let current: {id:string}|null={id:'season-1'}, ingests=0, proofs=0, mode='normal', failure=false;
  const db={select:()=>{proofs++;return chain(()=>current?[{saved:current}]:[]);}};
  const ingestMetadata=async()=>{ingests++;if(failure)throw Error('Temporary ingest failure');if(mode==='deleted')current={id:'season-2'};return current??{id:'stale'};};
  const create=compile(seasonPublisherSource,'groupedSeasonPublisher',{...common,getDb:()=>db,ingestMetadata});
  return {create,counts:()=>({ingests,proofs}),state:(value:string)=>{mode=value;if(value!=='normal')current=null;},fail:(value:boolean)=>{failure=value;},repair:()=>{current={id:'repaired'};mode='normal';}};
}
const remote={provider:'tmdb',externalId:'42:season:1',kind:'season',seasonNumber:1}, parent={showId:'show',tmdbId:'42',seasonNumber:1};
test('one successful season publication is reused only after fresh ownership proof per child', async () => {
  const f=seasonHarness(),publish=f.create();
  expect(await publish(remote,remote,parent)).toEqual({id:'season-1'});expect(await publish(remote,remote,parent)).toEqual({id:'season-1'});
  expect(f.counts()).toEqual({ingests:1,proofs:2});
  await publish(remote,remote,{...parent,showId:'other'});expect(f.counts().ingests).toBe(2);
  await f.create()(remote,remote,parent);expect(f.counts().ingests).toBe(3);
  for(const required of ['eq(media.id,saved.id)','eq(media.catalogueExcluded,false)','eq(seasons.showId,parent.showId)','eq(seasons.seasonNumber,parent.seasonNumber)',"source.external_id=",'tmdb:anthology','metadataSnapshots.raw'])
    expect(seasonPublisherSource).toContain(required);
});
test('deleted seasons republish, while moved/excluded/anthology-invalid ownership falls back and never returns the stale UUID', async () => {
  const deleted=seasonHarness(),publish=deleted.create();await publish(remote,remote,parent);deleted.state('deleted');
  expect(await publish(remote,remote,parent)).toEqual({id:'season-2'});expect(deleted.counts()).toEqual({ingests:2,proofs:3});
  for(const invalid of ['moved','excluded','anthology']) {
    const f=seasonHarness(),load=f.create();await load(remote,remote,parent);f.state(invalid);
    await expect(load(remote,remote,parent)).rejects.toBeInstanceOf(Conflict);expect(f.counts().ingests).toBe(2);
    f.repair();expect(await load(remote,remote,parent)).toEqual({id:'repaired'});expect(f.counts().ingests).toBe(3);
  }
});
test('failed publication is not memoized into the next ordinary retry', async () => {
  const f=seasonHarness(),publish=f.create();f.fail(true);await expect(publish(remote,remote,parent)).rejects.toThrow('Temporary');
  f.fail(false);await publish(remote,remote,parent);expect(f.counts().ingests).toBe(2);
});

test('the frozen transform changes only the two isolated catalogue files and records reproducible hashes', () => {
  const directory=mkdtempSync('/private/tmp/coast-grouped-generic-');mkdirSync(join(directory,'src/lib/catalogue'),{recursive:true});
  try {
    for(const name of ['trakt-identity.server.ts','tmdb-match.server.ts'])writeFileSync(join(directory,'src/lib/catalogue',name),readFileSync(join(repo,'src/lib/catalogue',name)));
    const manifest=applyGroupedGenericTransform(directory);expect(manifest).toHaveLength(2);
    for(const {file,inputSha256,outputSha256} of manifest){expect(inputSha256).not.toBe(outputSha256);expect(inputSha256).toHaveLength(64);
      const source=readFileSync(join(directory,'src/lib/catalogue',file),'utf8');
      const parsed=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TS) as ts.SourceFile & {parseDiagnostics:unknown[]};expect(parsed.parseDiagnostics).toEqual([]);
    }
    const identity=readFileSync(join(directory,'src/lib/catalogue/trakt-identity.server.ts'),'utf8');
    expect(identity).toContain('groupedTraktItem(record, story.id)');expect(identity).toContain('bindTraktEpisodeByTmdb(show.id, record.show, record.episode)');
    expect(identity).not.toContain('return ingestMetadata(');
    const matcher=readFileSync(join(directory,'src/lib/catalogue/tmdb-match.server.ts'),'utf8');
    expect(matcher).toContain('const publishSeason = groupedSeasonPublisher()');expect(matcher).toContain('const savedSeason = await publishSeason(season,canonicalSeason,parent)');
    expect(matcher).toContain('return { saved: await ingestMetadata({ ...slot!');
    expect(()=>applyGroupedGenericTransform(directory)).toThrow('Frozen generic source hash');
    expect(()=>applyGroupedGenericTransform(repo)).toThrow('isolated /private/tmp');
  } finally {rmSync(directory,{recursive:true,force:true});}
});
