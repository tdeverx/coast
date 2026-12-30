import {afterAll, beforeAll, expect, test} from 'bun:test';
import {closeDb, getSql} from '../src/lib/server/db';
import {refreshTasteCaches} from '../src/lib/social/taste-cache.server';
import {workTasteFeatures} from '../src/lib/social/work-features.server';
import {personTaste, workTraits} from '../src/lib/social/taste-said.server';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
const viewer = crypto.randomUUID();
const shows = Array.from({length:4}, () => crypto.randomUUID());
const tags = [['spaceship'], ['dragon'], ['spaceship', 'dragon'], []];

beforeAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  const sql = getSql();
  await sql`insert into users(id,username) values (${viewer},'Reader')`;
  for (const [i,id] of shows.entries()) {
    await sql`insert into media(id,kind,title,genres,poster_path)
      values (${id},'show',${'Harbour ' + i},array['Sci-Fi & Fantasy'],'/sample')`;
    const features = {tags:tags[i].concat('Unlisted subject').map((name,j) => ({name,id:'source:'+j}))};
    await sql`insert into work_features(work_id,provider,features) values (${id},'tmdb',${features}::jsonb)`;
  }
  await sql`insert into taste_statements(user_id,trait,name,how,updated_at) values
    (${viewer},'genre:science fiction','Science Fiction',-2,now()-interval '1 day'),
    (${viewer},'genre:sci-fi','Sci-Fi',2,now()),
    (${viewer},'genre:fantasy','Fantasy',-2,now())`;
});
afterAll(async () => {
  if (process.env.COAST_DB_TEST === '1') await closeDb();
});

run('the newest equivalent answer wins and an uncertain show cannot supply its own match', async () => {
  const {taste} = await personTaste(viewer);
  const traits = await workTraits(shows);
  const [space, fantasy, both, neither] = shows.map(id => taste.matchOf(traits.get(id)!, null));
  expect(space.hidden).toBe(false);
  expect(space.score!).toBeGreaterThan(50);
  expect(fantasy.hidden).toBe(true);
  expect(both.hidden).toBe(true);
  expect(neither).toMatchObject({score:null, hidden:false, against:false});
  expect(traits.get(shows[3])?.unsure).toEqual(['genre:science fiction', 'genre:fantasy']);
  for (const work of traits.values()) expect(work.traits).not.toContain('tag:unlisted subject');
});

run('the worker uses the same confirmed sides, retains hidden tags and leaves raw evidence alone', async () => {
  const sql = getSql();
  const features = await workTasteFeatures(shows);
  expect(shows.map(id => features.get(id)?.genres?.map(feature => feature.name) ?? [])).toEqual([
    ['Science fiction'], ['Fantasy'], ['Science fiction','Fantasy'], [],
  ]);
  expect(features.get(shows[3])?.tags).toEqual([{id:'source:0', name:'Unlisted subject'}]);
  await sql`insert into ratings(user_id,media_id,value) values (${viewer},${shows[0]},5)`;
  expect((await refreshTasteCaches()).refreshed).toBe(1);
  await personTaste(viewer);
  await workTraits(shows);
  expect((await refreshTasteCaches()).refreshed).toBe(0);
  expect(await sql`select trait, how from taste_statements where user_id=${viewer} order by trait`)
    .toEqual([{trait:'genre:fantasy',how:-2}, {trait:'genre:sci-fi',how:2}, {trait:'genre:science fiction',how:-2}]);
  const [show] = await sql`select m.genres,f.features->'tags'->0->>'id' as tag
    from media m join work_features f on f.work_id=m.id where m.id=${shows[0]}`;
  expect(show).toEqual({genres:['Sci-Fi & Fantasy'],tag:'source:0'});
});
