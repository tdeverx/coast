import {beforeAll, beforeEach, expect, spyOn, test} from 'bun:test';
import {getFeatureConfig} from '../src/lib/server/features';
import {personCredits, personDetailData, personShelf} from '../src/lib/catalogue/details.server';
import {searchContent} from '../src/lib/server/queries/search-content';
import * as tmdb from '../src/lib/providers/tmdb/connection.server';
import {TmdbAdapter} from '../src/lib/providers/tmdb/adapter.server';
import {knownPeople} from '../src/lib/catalogue/screen-credits.server';
import {getSql} from '../src/lib/server/db';
import {findTaste, keepTaste, pickTastePerson, sayTaste, suggested, tastePage, tasteOffers, tasteAnswers} from '../src/lib/social/taste-said.server';
import {answerTitle} from '../src/lib/social/title-taste.server';
import {personalModel, selectedItemMatches} from '../src/lib/social/taste-personal-match.server';
import {refreshTasteCaches} from '../src/lib/social/taste-cache.server';
import {recommendationRows} from '../src/lib/recommendations/query.server';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
const owner = crypto.randomUUID();
const second = crypto.randomUUID();
const [lead, cameo, both, namesake, other] = Array.from({length:5}, () => crypto.randomUUID());
const actor = {id:'tmdb:346', name:'Indigo Peak'};

beforeAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  const db = getSql();
  await db`insert into users(id,username) values (${owner},'vista'), (${second},'glade')`;
  for (const [iv, id] of [lead, cameo, both, namesake, other].entries()) {
    await db`insert into media(id, kind, title, genres, poster_path) values
      (${id}, 'movie', ${'Night Signal ' + iv}, array['Drama'], '/poster')`;
    const cast = id === other ? [] : id === namesake ? [{id:'tmdb:347', name:'Indigo Peak', order:1}]
      : [{...actor, order:id === lead ? 0 : 80}];
    const credits = id === both ? [{id:'346', name:'Indigo Peak', role:'Director'}]
      : id === other ? [{id:'999', name:'Ruby Mist', role:'Director'}] : [];
    await db`insert into work_features(work_id, provider, features) values (${id},'tmdb',${{cast}}::jsonb)`;
    await db`insert into metadata_snapshots(media_id, provider, raw) values (${id},'tmdb',${{facts:{credits}}}::jsonb)`;
  }
});

beforeEach(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  const db = getSql();
  await db`delete from taste_statements`;
  await db`delete from ratings`;
});

const row = async () => (await recommendationRows(owner, 'recommendations',
  new URL('https://coast.invalid/?category=screen'))).items.map(item => item.id);

run('an explicit answer alone can surface both a cameo and a lead without pinning, sharing or mixing namesakes', async () => {
  const db = getSql();
  expect(await row()).toEqual([]);
  await sayTaste(owner, 'person:346', 2, 'Untrusted name');
  const read = await selectedItemMatches(owner, [lead, cameo, both, namesake]);
  expect(read.get(lead)!.score).toBe(read.get(both)!.score);
  expect(read.get(cameo)!.score!).toBeLessThan(read.get(lead)!.score!);
  expect(read.get(cameo)!.score!).toBeGreaterThan(50);
  for (const id of [lead,cameo]) {
    const match = read.get(id)!;
    expect(match.reasons?.[0]).toMatchObject({trait:'person:346',short:'You love Indigo Peak',points:match.score! - 50});
  }
  expect(read.get(namesake)!.score).toBeNull();
  expect((await row()).sort()).toEqual([lead, cameo, both].sort());
  expect((await row()).at(-1)).toBe(cameo);
  expect((await tastePage(owner)).said).toMatchObject([{name:actor.name, trait:'person:346', how:2}]);
  expect((await findTaste(owner, 'indigo')).map(c => c.trait).sort()).toEqual(['person:346','person:347']);
  expect((await tastePage(second)).said).toEqual([]);
  expect((await tasteAnswers(owner)).traits).toEqual({'person:346':2});
  expect((await tasteAnswers(second)).traits).toEqual({});
  expect((await personDetailData(owner,346)).person.name).toBe(actor.name);
  expect((await personCredits(owner,346)).total).toBe(3);
  expect((await selectedItemMatches(second, [lead])).get(lead)?.score).toBeNull();
  expect(await db`select * from tracking_state where user_id=${owner}`).toHaveLength(0);
  await sayTaste(owner, 'genre:drama', -2);
  expect(await suggested(owner, [lead,cameo,both,namesake].map(id => ({id})))).toEqual([{id:lead},{id:both}]);
  await sayTaste(owner, 'genre:drama', 2);
  await sayTaste(owner, 'person:346', -2);
  expect(await suggested(owner, [lead,cameo,both,namesake].map(id => ({id})))).toEqual([{id:cameo},{id:namesake}]);
});

run('an old unique name is still editable and a shared name never selects an identity', async () => {
  const db = getSql();
  await db`insert into taste_statements(user_id,trait,name,how) values
    (${owner},'by:ruby mist','Ruby Mist',2),(${owner},'by:indigo peak','Indigo Peak',-2)`;
  const get = async () => selectedItemMatches(owner, [other, lead, both, namesake]);
  const seen = await get();
  expect(seen.get(other)?.score!).toBeGreaterThan(50);
  for (const id of [lead,both,namesake]) expect(seen.get(id)?.score).toBeNull();
  const page = await tastePage(owner);
  expect(page.said.map(s => s.trait).sort()).toEqual(['by:indigo peak','person:999']);
  const options = [{trait:'person:346' as const,title:'Night Signal 0'},{trait:'person:347' as const,title:'Night Signal 3'}];
  expect(page.said.find(s => s.trait === 'by:indigo peak')?.picks).toEqual(options);
  expect(page.groups.flatMap(g => g.all).find(s => s.trait === 'by:indigo peak')?.picks).toEqual(options);
  await expect(pickTastePerson(owner,'by:indigo peak','person:999')).rejects.toThrow('Choose a person');
  await expect(pickTastePerson(second,'by:indigo peak','person:346')).rejects.toThrow('Choose a person');
  await sayTaste(owner,'person:346',1);
  await expect(pickTastePerson(owner,'by:indigo peak','person:346')).rejects.toThrow('existing answer');
  await pickTastePerson(owner,'by:indigo peak','person:347');
  expect((await tasteAnswers(owner)).traits).toEqual({'person:346':1,'person:347':-2,'person:999':2});
  expect((await get()).get(namesake)?.score!).toBeLessThan(50);
  await keepTaste(owner, 'person:999');
  expect([...(await db`select trait,sure from taste_statements where sure`)]).toMatchObject([{trait:'by:ruby mist',sure:true}]);
  await sayTaste(owner,'person:999',-1);
  expect((await get()).get(other)?.score!).toBeLessThan(50);
  expect([...(await db`select trait from taste_statements where name='Ruby Mist'`)]).toMatchObject([{trait:'person:999'}]);
  await sayTaste(owner,'person:999',null);
  await sayTaste(owner,'person:346',null);
  await sayTaste(owner,'person:347',null);
  expect((await tastePage(owner)).said).toEqual([]);
});

run('a trained viewer also gets the actor-only match in the real shortlist and rows', async () => {
  const db = getSql();
  await db`insert into media(kind,title,genres)
    select 'movie','Frost Lane '||n,array['Comedy'] from generate_series(1, 12) n`;
  await db`insert into ratings(user_id,media_id,value)
    select ${owner},id,4 from media where title like 'Frost Lane %'`;
  await sayTaste(owner,'person:346',2);
  await refreshTasteCaches();
  const scores = await selectedItemMatches(owner, [lead,cameo,both]);
  expect(scores.get(lead)!.score!).toBeGreaterThan(scores.get(cameo)!.score!);
  expect(scores.get(cameo)!.score!).toBeGreaterThan(50);
  const kept = await db`select score from user_taste_scores where user_id=${owner} and work_id=${cameo}`;
  expect(kept[0]?.score).toBe(scores.get(cameo)!.score);
  const inspected = await selectedItemMatches(owner,[lead,cameo],true);
  for (const id of [lead,cameo]) {
    const reason = inspected.get(id)?.reasons?.[0];
    expect(reason).toEqual(scores.get(id)?.reasons?.[0]);
    expect(reason).toMatchObject({trait:'person:346',short:'You love Indigo Peak'});
    expect(reason?.points).toBeGreaterThan(0);
  }
  expect(await row()).toEqual(expect.arrayContaining([lead,cameo,both]));
});

const search = (user:string, text:string, scope = 'library') =>
  searchContent(user,new URL(`https://coast.invalid/search?scope=${scope}&surface=watch&q=${encodeURIComponent(text)}`));

run('the first local answer survives a failed provider and the multi response brings a person and a title in one request', async () => {
  const paths:string[] = [];
  const remote = spyOn(tmdb,'getTmdb').mockResolvedValue(new TmdbAdapter(async path => {
    paths.push(path);
    if (path.includes('Indigo')) throw new Error('offline');
    return {results:[
      {media_type:'person',id:451,name:'Moon Vale',known_for:[{name:'Paper Skies'}],profile_path:'/moon.jpg'},
      {media_type:'movie',id:452,title:'Moon Vale'},
    ]};
  }));
  try {
    const local = await search(owner,'Indigo Peak');
    expect(local.people?.map(one => one.id).sort()).toEqual([346,347]);
    expect(paths).toHaveLength(0);
    const answer = await search(owner,'Moon Vale','all');
    expect(paths).toHaveLength(1);
    expect(paths[0]).toContain('/3/search/multi?');
    expect(answer.people).toMatchObject([{id:451,name:'Moon Vale',knownFor:'Paper Skies',here:false}]);
    expect(answer.people?.[0].portrait).toContain('/moon.jpg');
    expect(answer.items.map(item => item.title)).toContain('Moon Vale');
    expect((await search(owner,'Indigo Peak','all')).failed).toBe(true);
    expect((await search(owner,'Indigo Peak')).people).toEqual(local.people);
  } finally { remote.mockRestore(); }
});

run('a person in the multi response never prevents the existing fallback title lookup', async () => {
  const paths:string[] = [];
  const remote = spyOn(tmdb,'getTmdb').mockResolvedValue(new TmdbAdapter(async path => {
    paths.push(path);
    return {results:paths.length === 1
      ? [{media_type:'person',id:60001,name:'Golden Sound',known_for:[{title:'Glass Storm'}]}]
      : [{media_type:'movie',id:60002,title:'Golden Sound'}]};
  }));
  try {
    const answer = await search(owner,'Golden Sound','all');
    expect(answer.people?.[0]).toMatchObject({id:60001,name:'Golden Sound'});
    expect(answer.items.map(item => item.title)).toContain('Golden Sound');
    expect(paths).toHaveLength(2);
  } finally { remote.mockRestore(); }
});

run('a managed viewer loses hidden credits in answers, discovery, training, explanations and direct lookups', async () => {
  const db = getSql();
  const viewer = crypto.randomUUID();
  await db`insert into users(id,username,settings,access_defaults) values
    (${viewer},'meadow','{"featurePermissions":{"requests":true}}','{"libraryOnly":true}')`;
  await db`update users set settings='{"features":{"homeProfiles":true,"newInterface":true,"requests":true},
    "featurePermissions":{"homeProfiles":true,"newInterface":true,"requests":true}}' where id=${second}`;
  await db`insert into taste_statements(user_id,trait,name,how) values
    (${viewer},'person:999','Ruby Mist',2),(${viewer},'person:346','Indigo Peak',2)`;
  await db`insert into ratings(user_id,media_id,value) values (${viewer},${other},5)`;
  await db`update metadata_snapshots set certificate='U' where media_id=${lead}`;
  await db`insert into home_profiles(owner_id,member_id,maximum_rating,hide_unrated,policy)
    values (${second},${viewer},12,true,'{"jellyfin":{},"parts":{"taste":true}}')`;
  expect((await getFeatureConfig(viewer)).features.personalisation).toBe(true);
  const allowed = await knownPeople(viewer,{ids:['999','346']});
  expect(allowed.find(c => c.id === '346')?.visible).toBe(true);
  expect(allowed.find(c => c.id === '999')?.visible).toBe(false);
  expect((await tastePage(viewer)).said.map(s => s.trait)).toEqual(['person:346']);
  expect(await findTaste(viewer,'Ruby')).toEqual([]);
  expect((await search(viewer,'Ruby')).people ?? []).toEqual([]);
  expect((await search(viewer,'Indigo')).people).toMatchObject([{id:346, knownFor:'Night Signal 0'}]);
  const remote = spyOn(tmdb,'getTmdb').mockResolvedValue(new TmdbAdapter(async () => ({
    results:[{media_type:'person',id:999,name:'Ruby Mist',known_for:[{title:'Hidden Credit'}]}],
  })));
  try { expect((await search(viewer,'Ruby','all')).people ?? []).toEqual([]); }
  finally { remote.mockRestore(); }
  expect((await tasteAnswers(viewer)).traits).toEqual({'person:346':2});
  expect((await personDetailData(viewer,346)).person).toMatchObject({name:actor.name,biography:''});
  const shown = await personCredits(viewer,346);
  expect(shown.total).toBe(1);
  expect(shown.items.map(one => one.id)).toEqual([lead]);
  for (const ask of [personDetailData, personCredits, personShelf]) {
    await expect(ask(viewer,999)).rejects.toThrow('not found');
  }
  expect(await tasteOffers(viewer,other)).toEqual([]);
  await expect(sayTaste(viewer,'person:999',1,'Ruby Mist')).rejects.toThrow('not found');
  await db`insert into taste_statements(user_id,trait,name,how) values (${viewer},'by:indigo peak','Indigo Peak',2)`;
  const old = (await tastePage(viewer)).said.find(s => s.trait === 'by:indigo peak');
  expect(old?.picks).toEqual([{trait:'person:346',title:'Night Signal 0'}]);
  await expect(pickTastePerson(viewer,'by:indigo peak','person:347')).rejects.toThrow('Choose a person');
  await sayTaste(viewer,'by:indigo peak',null);
  await refreshTasteCaches();
  expect(JSON.stringify(await personalModel(viewer,'movie'))).not.toContain('Ruby Mist');
  const answers = await selectedItemMatches(viewer,[other,lead],true);
  expect(answers.has(other)).toBe(false);
  expect(JSON.stringify(answers.get(lead))).not.toContain('Ruby Mist');
  // No training title is in the regular history now. Its standalone answer
  // still has to be covered by the read-time check after access changes.
  await db`delete from ratings where user_id=${viewer}`;
  await answerTitle(viewer,lead,2);
  await refreshTasteCaches();
  expect((await personalModel(viewer,'movie'))?.works).toBe(1);
  await db`update metadata_snapshots set certificate='18' where media_id=${lead}`;
  expect(await personalModel(viewer,'movie')).toBeNull();
  await db`update home_profiles set policy='{"parts":{"taste":false}}' where member_id=${viewer}`;
  await expect(sayTaste(viewer,'person:346',1)).rejects.toThrow();
});
