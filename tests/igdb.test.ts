import { expect, test } from 'bun:test';
import { IgdbAdapter, mapIgdbGame } from '../src/lib/providers/igdb/adapter.server';
import { ProviderHttpError } from '../src/lib/server/security/provider-fetch';
import { JobYield } from '../src/lib/server/queue/execution';
import { supportsProviderField } from '../src/lib/providers/capabilities';

const credentials = () => ({ clientId: crypto.randomUUID(), clientSecret: 'fixture-secret' });
const token = { access_token: 'fixture-token', expires_in: 3600, token_type: 'bearer' };
const fixture = {
  id: 1942, name: 'Fixture game', summary: 'A game', first_release_date: 1431993600,
  rating: 78, rating_count: 11,
  release_dates:[{id:703,date:1431993600,human:'May 19, 2015',platform:{name:'PC'}}],
  cover: { image_id: 'cover123' }, artworks: [{ image_id: 'art123' }],
  platforms: [{ name: 'PC' }, { name: 'PC' }], genres: [{ name: 'Role-playing (RPG)' }],
  involved_companies: [
    { company: { name: 'Developer' }, developer: true },
    { company: { name: 'Publisher' }, publisher: true },
  ],
};

test('IGDB maps expanded metadata and derives artwork only from validated image IDs', () => {
  const game = mapIgdbGame(fixture);
  expect(game.externalId).toBe('1942');
  expect(game.releaseDate).toBe('2015-05-19');
  expect(game.catalogueFacts).toMatchObject({audience:{score:78,votes:11,scale:100},
    releaseDates:[{id:'703',date:'2015-05-19',platform:'PC'}]});
  expect(game.platforms).toEqual(['PC']);
  expect(game.developers).toEqual(['Developer']);
  expect(game.publishers).toEqual(['Publisher']);
  expect(game.posterPath).toBe('https://images.igdb.com/igdb/image/upload/t_cover_big/cover123.jpg');
  expect(mapIgdbGame({ id: 1, name: 'Undated' }).releaseDate).toBeNull();
  expect(() => mapIgdbGame({ ...fixture, cover: { image_id: '../malicious' } })).toThrow();
  expect(supportsProviderField('igdb', 'game', 'metadata', 'read')).toBe(true);
  expect(supportsProviderField('igdb', 'screen', 'metadata', 'read')).toBe(false);
  expect(supportsProviderField('igdb', 'game', 'history', 'write')).toBe(false);
});

test('editions carry explicit parent evidence while remakes and remasters remain separate',()=>{
  const parent={id:1942,name:'Main game'};
  expect(mapIgdbGame({id:20,name:'Gold edition',version_title:'Gold',version_parent:parent}).relationship).toBe('edition');
  for(const type of ['Remake','Remaster','DLC','Expansion','Bundle'])
    expect(mapIgdbGame({id:20,name:type,game_type:{type},version_parent:parent}).relationship).toBeUndefined();
  expect(mapIgdbGame({id:20,name:'Unverified',parent_game:parent}).relationship).toBeUndefined();
});

test('rich metadata validates YouTube IDs and screenshots and preserves optional completion estimates',async()=>{
  const rich={...fixture,screenshots:[{image_id:'shot123'}],videos:[{name:'Trailer',video_id:'abcdefghijk'},{video_id:'https://example.com/'}],age_ratings:[{rating_category:{rating:'18'},organization:{name:'PEGI'}}]};
  const adapter=new IgdbAdapter(credentials(),async(path)=>path==='/v4/game_time_to_beats'?[{normally:3600,count:5}]:[rich],async()=>token);
  expect((await adapter.details('1942')).catalogueFacts).toMatchObject({
    screenshots:['https://images.igdb.com/igdb/image/upload/t_1080p/shot123.jpg'],
    videos:[{id:'abcdefghijk',name:'Trailer'}],certificates:[{organization:'PEGI',rating:'18'}],timeToBeat:{normally:3600,count:5},detailsVersion:2,
  });
  const unavailable=new IgdbAdapter(credentials(),async(path)=>{if(path==='/v4/game_time_to_beats')throw new ProviderHttpError(503);return [rich];},async()=>token);
  expect((await unavailable.details('1942')).title).toBe(fixture.name);
});

test('port parents resolve in one batch and ambiguous links remain ungrouped',async()=>{
  let lookups=0;
  const adapter=new IgdbAdapter(credentials(),async(_path,init)=>{
    if(String(init?.body).includes('where ports =')){lookups++;return [{id:1,name:'Original',ports:[2,3]},{id:4,name:'Conflicting',ports:[3]}];}
    return [{id:2,name:'Console port',game_type:{type:'Port'}},{id:3,name:'Ambiguous port',game_type:{type:'Port'}}];
  },async()=>token);
  const {items}=await adapter.search('Port');
  expect(items[0].parent?.externalId).toBe('1');expect(items[0].relationship).toBe('port');
  expect(items[1].relationship).toBeUndefined();expect(lookups).toBe(1);
});

test('app authentication keeps the secret in the POST body and reuses a token for concurrent searches', async () => {
  const creds = credentials();
  let authCalls = 0;
  const bodies: string[] = [];
  const adapter = new IgdbAdapter(creds, async (path, init) => {
    expect(path).toBe('/v4/games');
    expect(new Headers(init?.headers).get('authorization')).toBe('Bearer fixture-token');
    expect(new Headers(init?.headers).get('client-id')).toBe(creds.clientId);
    bodies.push(String(init?.body));
    return [fixture];
  }, async (path, init) => {
    authCalls++;
    expect(path).toBe('/oauth2/token');
    expect(init?.method).toBe('POST');
    const body = new URLSearchParams(String(init?.body));
    expect(body.get('grant_type')).toBe('client_credentials');
    expect(body.get('client_secret')).toBe(creds.clientSecret);
    return token;
  });
  const query = 'A "game"; limit 500; \\';
  const results = await Promise.all([adapter.search(query, 2), adapter.details('1942')]);
  expect(authCalls).toBe(1);
  expect(results[0].items[0].externalId).toBe('1942');
  expect(bodies[0]).toContain(`search ${JSON.stringify(query)};`);
  expect(bodies[0]).toContain('offset 60;');
});

test('401 renews an app token once and rate limits never become uncontrolled retries', async () => {
  let authCalls = 0, apiCalls = 0;
  const adapter = new IgdbAdapter(credentials(), async (_, init) => {
    apiCalls++;
    if (apiCalls === 1) throw new ProviderHttpError(401);
    expect(new Headers(init?.headers).get('authorization')).toBe('Bearer token2');
    return [fixture];
  }, async () => ({ ...token, access_token: `token${++authCalls}` }));
  expect((await adapter.details('1942')).title).toBe(fixture.name);
  expect(authCalls).toBe(2);
  expect(apiCalls).toBe(4); // Initial retry, completion estimate and separate logos; gallery shares games.
  let rateCalls = 0;
  const limited = new IgdbAdapter(credentials(), async () => {
    rateCalls++; throw new ProviderHttpError(429, 75);
  }, async () => token);
  await expect(limited.search('Game')).rejects.toMatchObject({ status: 429, retryAfterSeconds: 75 });
  expect(rateCalls).toBe(1);
});

test('malformed upstream responses are 502 while invalid search and identity inputs never hit IGDB', async () => {
  let calls = 0;
  const adapter = new IgdbAdapter(credentials(), async () => { calls++; return [{ id: 1 }]; }, async () => token);
  await expect(adapter.details('1; limit 500')).rejects.toThrow();
  await expect(adapter.search('', 1)).rejects.toThrow();
  await expect(adapter.search('Game', 0)).rejects.toThrow();
  expect(calls).toBe(0);
  await expect(adapter.search('Game')).rejects.toMatchObject({ status: 502, code: 'igdb_unavailable' });
  const absent = new IgdbAdapter(credentials(), async () => [], async () => token);
  await expect(absent.details('1942')).rejects.toMatchObject({ status: 404 });
});

test('invalid OAuth responses and repeated rejection do not reveal secrets or loop', async () => {
  const invalid = new IgdbAdapter(credentials(), async () => [fixture], async () => ({ error: 'fixture-secret' }));
  await expect(invalid.search('Game')).rejects.toMatchObject({ status: 502 });
  let calls = 0;
  const rejected = new IgdbAdapter(credentials(), async () => { calls++; throw new ProviderHttpError(401); }, async () => token);
  await expect(rejected.search('Game')).rejects.toBeInstanceOf(ProviderHttpError);
  expect(calls).toBe(2);
});

test('adapter does not hide requests behind a FIFO before the shared priority transport',async()=>{
  const releases:(()=>void)[]=[],started:string[]=[];
  let ready!:()=>void;
  const allEntered=new Promise<void>(resolve=>{ready=resolve;});
  const adapter=new IgdbAdapter(credentials(),async(_path,init)=>{
    started.push(String(init?.body));
    const pending=new Promise<void>(resolve=>releases.push(resolve));
    if(started.length===3)ready();
    await pending;return [fixture];
  },async()=>token);
  const searches=['Background one','Background two','Interactive'].map(query=>adapter.search(query));
  await allEntered;
  expect(started).toHaveLength(3);
  for(const release of releases)release();
  await Promise.all(searches);
});

test('discovery uses ranked IGDB visits, preserves rank and excludes future releases from recent queries',async()=>{
  const calls:{path:string;body:string}[]=[];
  const adapter=new IgdbAdapter(credentials(),async(path,init)=>{
    calls.push({path,body:String(init?.body)});
    if(path==='/v4/popularity_primitives')return [{game_id:2},{game_id:1},{game_id:2}];
    return [{id:1,name:'First'},{id:2,name:'Second'}];
  },async()=>token);
  expect((await adapter.discover('trending')).map(g=>g.externalId)).toEqual(['2','1']);
  expect(calls[0].body).toContain('popularity_type = 1');
  expect(calls[1].body).toContain('id = (2,1)');
  await adapter.discover('recent');
  expect(calls[2].body).toContain('first_release_date <=');
  expect(calls[2].body).toContain('sort first_release_date desc');
});

test('similar games preserve provider ordering, omit self and validate IDs before queries',async()=>{
 const requests:string[]=[];
 const adapter=new IgdbAdapter(credentials(),async(_path,init)=>{const body=String(init?.body);requests.push(body);return body.includes('fields similar_games')?[{similar_games:[1942,7,8,7]}]:[{id:8,name:'Eight'},{id:7,name:'Seven'}];},async()=>token);
 expect((await adapter.recommendations('1942')).map(game=>game.externalId)).toEqual(['7','8']);
 expect(requests[1]).toContain('id = (7,8)');
 await expect(adapter.recommendations('1; limit 500')).rejects.toThrow();expect(requests).toHaveLength(2);
});


test('details coalesce metadata and gallery fields without sharing identities or losing optional media',async()=>{
 const calls:{path:string;body:string}[]=[];
 const rich={...fixture,game_localizations:[{name:'Regional',cover:{image_id:'regional'}}],
  artworks:[{image_id:'textless',image_type:{name:'Textless backdrop'}}],screenshots:[{image_id:'shot'}],
  external_games:[{uid:'123',url:'https://store.steampowered.com/app/123/'}]};
 const adapter=new IgdbAdapter(credentials(),async(path,init)=>{
  calls.push({path,body:String(init?.body)});
  if(path==='/v4/game_time_to_beats')return [{normally:7200,count:2}];
  if(path==='/v4/logos')return [{image_id:'logo'}];
  return [rich];
 },async()=>token);
 const detail=await adapter.details('1942');
 expect(calls.map(call=>call.path)).toEqual(['/v4/games','/v4/game_time_to_beats','/v4/logos']);
 for(const field of ['version_parent.name','screenshots.image_id','artworks.image_type.name','game_localizations.cover.image_id'])expect(calls[0].body).toContain(field);
 expect(detail.identities).toEqual([{provider:'steam',externalId:'123'}]);
 expect(detail.catalogueFacts?.gallery?.map(asset=>asset.label)).toEqual(expect.arrayContaining(['Fixture game · Cover','Regional · Regional cover','Fixture game · Logo 1']));
 expect(detail.catalogueFacts).toMatchObject({detailsVersion:2,timeToBeat:{normally:7200,count:2}});
});

test('optional gallery validation and resource failures preserve details; cancelled coalesced reads stop',async()=>{
 let games=0;
 const adapter=new IgdbAdapter(credentials(),async(path)=>{
  if(path!=='/v4/games')throw new ProviderHttpError(503);
  games++;return [{...fixture,game_localizations:'invalid optional resource'}];
 },async()=>token);
 const detail=await adapter.details('1942');
 expect(detail.title).toBe(fixture.name);expect(detail.catalogueFacts?.detailsVersion).toBe(2);
 expect(detail.catalogueFacts?.gallery).toBeUndefined();expect(games).toBe(1);
 expect(detail.catalogueFacts?.detailsIncomplete).toEqual(['timeToBeat','gallery']);
 const controller=new AbortController();
 const aborted=new IgdbAdapter(credentials(),async()=>{controller.abort();return [fixture];},async()=>token);
 await expect(aborted.details('1942',controller.signal)).rejects.toThrow();
});


test('coalesced gallery survives unavailable logos and time estimates without extra games requests',async()=>{
 const calls:string[]=[];
 const adapter=new IgdbAdapter(credentials(),async(path)=>{
  calls.push(path);
  if(path!=='/v4/games')throw new ProviderHttpError(503);
  return [fixture];
 },async()=>token);
 const detail=await adapter.details('1942');
 expect(calls).toEqual(['/v4/games','/v4/game_time_to_beats','/v4/logos']);
 expect(detail.title).toBe(fixture.name);expect(detail.catalogueFacts?.detailsVersion).toBe(2);
 expect(detail.catalogueFacts?.gallery?.some(asset=>asset.label==='Fixture game · Cover')).toBe(true);
 expect(detail.catalogueFacts?.timeToBeat).toBeUndefined();
});

test('IGDB batches game details, times and logos by exact ID while retaining per-title fallback',async()=>{
 const reads:string[]=[];
 const adapter=new IgdbAdapter(credentials(),async(path,init)=>{
  reads.push(path);
  const body=String(init?.body);
  if(path==='/v4/games'){
   expect(body).toContain('where id = (2,3,4,5)');
   return [{id:4,name:'Conflicting times'}, {...fixture,id:3}, {id:2,name:'Second',version_parent:{id:1,name:'Parent'}}];
  }
  if(path==='/v4/game_time_to_beats'){
   expect(body).toContain('fields game_id,');
   return [{game_id:2,normally:2000},{game_id:4,count:1},{game_id:3,normally:3000},{game_id:4,count:2}];
  }
  expect(body).toContain('fields game,');
  return [{game:3,image_id:'title3'},{game:2,image_id:'title2'}];
 },async()=>token);
 const games=await adapter.detailsBatch(['2','3','4','5','3']);
 expect(reads).toEqual(['/v4/games','/v4/game_time_to_beats','/v4/logos']);
 expect(games.size).toBe(2);
 expect(games.get('2')?.parent?.externalId).toBe('1');
 for(const id of ['2','3']){
  const facts=games.get(id)?.catalogueFacts;
  expect(facts?.timeToBeat).toEqual({normally:Number(id)*1000});
  expect(facts?.detailsVersion).toBe(2);
  expect(facts?.detailsIncomplete).toEqual([]);
  expect(facts?.gallery?.filter(asset=>asset.artworkType==='logo').map(asset=>asset.image)).toEqual([
   'https://images.igdb.com/igdb/image/upload/t_original/title'+id+'.png',
  ]);
 }
 await expect(adapter.detailsBatch(['2; limit 500;'])).rejects.toThrow();
 await expect(adapter.detailsBatch(Array(11).fill('3'))).rejects.toThrow();
 expect(reads).toHaveLength(3);
});

test('ambiguous IGDB batches fall back without publishing unrelated or truncated metadata',async()=>{
 for(const payload of [[fixture,fixture],[fixture,{id:2,name:'Unrelated'}],[]]){
  const adapter=new IgdbAdapter(credentials(),async()=>payload,async()=>token);
  expect((await adapter.detailsBatch(['1942','3'])).size).toBe(0);
 }
 for(const payload of [[{image_id:'unknown'}],Array(500).fill({game:1942,image_id:'full'})]){
  const adapter=new IgdbAdapter(credentials(),async path=>path==='/v4/games'?[fixture]:path==='/v4/logos'?payload:[],async()=>token);
  expect((await adapter.detailsBatch(['1942','3'])).size).toBe(0);
 }
 const unsupported=new IgdbAdapter(credentials(),async()=>{throw new ProviderHttpError(400);},async()=>token);
 expect((await unsupported.detailsBatch(['1942','3'])).size).toBe(0);
 const optional=new IgdbAdapter(credentials(),async path=>{
  if(path==='/v4/games')return [fixture];
  throw new ProviderHttpError(503);
 },async()=>token);
 for(const detail of [(await optional.detailsBatch(['1942','3'])).get('1942'),await optional.details('1942')]){
  expect(detail?.catalogueFacts?.detailsIncomplete).toEqual(['timeToBeat','logos']);
  expect(Date.parse(detail?.catalogueFacts?.detailsCheckedAt??'')).toBeGreaterThan(0);
 }
});

test('IGDB detail reads propagate cancellation, cooldowns and lease loss even from optional resources',async()=>{
 for(const error of [new JobYield(),new ProviderHttpError(429,12),new ProviderHttpError(403)]){
  const adapter=new IgdbAdapter(credentials(),async path=>{
   if(path==='/v4/logos')throw error;
   return path==='/v4/games'?[fixture]:[];
  },async()=>token);
  await expect(adapter.detailsBatch(['1942','3'])).rejects.toBe(error);
  await expect(adapter.details('1942')).rejects.toBe(error);
 }
 const controller=new AbortController();
 const aborted=new IgdbAdapter(credentials(),async()=>{controller.abort();return [fixture];},async()=>token);
 await expect(aborted.detailsBatch(['1942','3'],controller.signal)).rejects.toThrow();
});
