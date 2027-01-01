import {beforeAll,expect,test} from 'bun:test';
import {getSql} from '../src/lib/server/db';
import {getFeatureConfig} from '../src/lib/server/features';
import {topicLiking} from '../src/lib/recommendations/topic-liking.server';
import {recommendationRows} from '../src/lib/recommendations/query.server';
import {refreshTasteCaches} from '../src/lib/social/taste-cache.server';
import {answerTitle} from '../src/lib/social/title-taste.server';
import {rowMatcher,selectedItemMatches} from '../src/lib/social/taste-personal-match.server';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
const owner = crypto.randomUUID();
const themes = ['heist','lighthouse','robot','baking'];
type Title = {id:string; kind:'movie'|'show'|'book'; theme:string};
const titles: Title[] = (['movie','show','book'] as const).flatMap(kind =>
  Array.from({length:28}, (_, n) => ({id:crypto.randomUUID(), kind, theme:themes[n % 4]})));
const of = (kind:Title['kind']) => titles.filter(title => title.kind === kind);

/** Something happened in this account that says nothing about taste. */
const stir = () => getSql()`update users set settings=settings||jsonb_build_object('stir',gen_random_uuid()) where id=${owner}`;
const models = async () => Object.fromEntries((await getSql()<{medium:string; at:string}[]>`
  select medium,published_at::text as at from user_taste_match_models where user_id=${owner} and fold=-1`).map(row => [row.medium,row.at]));
/** The place of every row in the table: it moves when a row is written again. */
const places = async () => new Map((await getSql()<{id:string; at:string}[]>`
  select work_id as id,ctid::text as at from user_taste_scores where user_id=${owner}`).map(row => [row.id,row.at]));
/** Numbers to nine places: what is really zero comes out as another tiny number when the same sum is done in another order. */
const rounded = (_: string, value: unknown) => typeof value === 'number' ? Number(value.toFixed(9)) : value;
const result = async () => JSON.stringify([
  await getSql()`select work_id,score,confidence,breakdown from user_taste_scores where user_id=${owner} order by work_id`,
  await getSql()`select medium,fold,model,evidence-'source' as evidence from user_taste_match_models where user_id=${owner} order by medium,fold`,
  await getSql()`select medium,root,fold from user_taste_match_members where user_id=${owner} order by root`], rounded);
/** What a refresh that keeps nothing makes of the same account. */
async function fromScratch() {
  await getSql()`update user_taste_match_models set evidence=evidence-'source' where user_id=${owner}`;
  await getSql()`delete from user_taste_scores where user_id=${owner}`;
  await stir();
  await refreshTasteCaches();
  return result();
}

beforeAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  const db = getSql();
  await db`insert into users(id,username,password_hash,settings) values(${owner},'harbour','fixture','{}')`;
  for (const {id,kind,theme} of titles) {
    if (kind === 'book') {
      await db`insert into works(id,kind,category) values(${id},'book','book')`;
      await db`insert into reading_works(id,kind,provider,external_id,source_url,title,subjects) values(${id},'book','openlibrary',${id},'https://fixture.invalid/book',${theme},array['Drama'])`;
    } else {
      await db`insert into media(id,kind,title,genres) values(${id},${kind},${theme},array['Drama'])`;
      if (kind === 'movie') await db`insert into movies(media_id) values(${id})`;
      else await db`insert into shows(media_id) values(${id})`;
    }
    await db`insert into work_features(work_id,provider,features) values(${id},'fixture',${{tags:[{id:'tag:'+theme,name:theme}]}}::jsonb)
      on conflict do nothing`;
  }
  for (const kind of ['movie','show'] as const) for (const {id,theme} of of(kind).slice(0,16))
    await db`insert into ratings(user_id,media_id,value) values(${owner},${id},${theme === 'heist' ? 5 : theme === 'baking' ? 1.5 : 3.5})`;
});

run('a refresh keeps every model and score that nothing changed, and gives what a full one gives', async () => {
  await refreshTasteCaches();
  const made = await models(), written = await places();
  expect(written.size).toBeGreaterThan(20);
  await stir();
  expect(await refreshTasteCaches()).toMatchObject({refreshed:1});
  expect(await models()).toEqual(made);
  expect(await places()).toEqual(written);
  const kept = await result();
  expect(await fromScratch()).toEqual(kept);
});

run('a rating only works out its own medium again', async () => {
  await refreshTasteCaches();
  const made = await models(), written = await places();
  await getSql()`update ratings set value=1 where user_id=${owner} and media_id=${of('show')[0].id}`;
  await refreshTasteCaches();
  const now = await models(), after = await places();
  expect(now.movie).toBe(made.movie);
  expect(now.show).not.toBe(made.show);
  for (const {id} of of('movie')) expect(after.get(id)).toBe(written.get(id));
  expect(of('show').some(({id}) => after.get(id) !== written.get(id))).toBe(true);
  const kept = await result();
  expect(await fromScratch()).toEqual(kept);
});

run('a title with other details gets another score, and one that is gone loses its own', async () => {
  const db = getSql();
  await refreshTasteCaches();
  const written = await places();
  const [changed,watched] = of('movie').slice(16).filter(({theme}) => theme === 'baking');
  await db`update work_features set features=${{tags:[{id:'tag:heist',name:'heist'}]}}::jsonb where work_id=${changed.id}`;
  await db`insert into tracking_state(user_id,media_id,watchlist) values(${owner},${watched.id},true)`;
  await refreshTasteCaches();
  const after = await places();
  expect(after.get(changed.id)).not.toBe(written.get(changed.id));
  expect(after.has(watched.id)).toBe(false);
  expect([...after].filter(([id,at]) => written.get(id) !== at).map(([id]) => id)).toEqual([changed.id]);
  const kept = await result();
  expect(await fromScratch()).toEqual(kept);
});

run('rows and cards still read the scores that were kept', async () => {
  await refreshTasteCaches();
  const rank = async () => (await recommendationRows(owner,'recommendations',new URL('http://coast.test/?category=screen&kind=movie')));
  const ids = of('movie').slice(16).map(({id}) => id);
  const read = async () => [...await selectedItemMatches(owner,ids)].map(([id,{score,pending}]) => [id,score,pending]);
  const before = await read();
  expect(before.every(([,,pending]) => pending === false)).toBe(true);
  const ranked = await rank(), liked = async () => (await topicLiking(owner))(ids.slice(0,4),'genre:drama'), liking = await liked();
  expect(liking).not.toBe(0);
  await stir();
  await refreshTasteCaches();
  expect(await read()).toEqual(before);
  expect(await rank()).toEqual(ranked);
  expect(await liked()).toBe(liking);
});

run('titles the models were made from get their match also when they are all that is asked for', async () => {
  const db = getSql();
  await refreshTasteCaches();
  const saved = await db<{medium:'movie'; fold:number; model:string; evidence:never}[]>`select medium,fold,model::text as model,evidence from user_taste_match_models where user_id=${owner} and medium='movie'`;
  const members = await db<{id:string; medium:'movie'; root:string; fold:number}[]>`select root as id,medium,root,fold from user_taste_match_members where user_id=${owner} and medium='movie'`;
  expect(members.length).toBeGreaterThan(3);
  const match = rowMatcher(owner,await getFeatureConfig(owner),'GB',{models:[...saved],members:[...members],kept:new Set()} as never);
  const {matches} = await match(members.map(({id}) => ({id,medium:'movie' as const})));
  expect([...matches.values()].map(({pending}) => pending)).toEqual(members.map(() => false));
});

run('a model is worked out again after a week, and what someone says counts at once', async () => {
  const db = getSql();
  await refreshTasteCaches();
  await db`update user_taste_match_models set published_at=now()-interval '8 days' where user_id=${owner} and medium='movie'`;
  const made = await models();
  expect(await refreshTasteCaches()).toMatchObject({refreshed:1});
  const now = await models();
  expect(now.movie).not.toBe(made.movie);
  expect(now.show).toBe(made.show);
  await answerTitle(owner,of('show')[20].id,-2);
  await refreshTasteCaches();
  expect((await models()).movie).toBe(now.movie);
  expect((await models()).show).not.toBe(now.show);
  const kept = await result();
  expect(await fromScratch()).toEqual(kept);
});

run('a few ratings of shows are helped by those of movies, and only then does a movie count for both', async () => {
  const db = getSql(), lent = async (medium:string) => (await db<{trust:number}[]>`select (vote->>'trust')::float as trust
    from user_taste_match_models m, jsonb_array_elements(m.evidence->'opinions') vote where user_id=${owner} and fold=-1 and medium=${medium}`).filter(({trust}) => trust < .3);
  const rate = (title:Title, value:number) => db`insert into ratings(user_id,media_id,value) values(${owner},${title.id},${value})
    on conflict (user_id,media_id) do update set value=excluded.value`;
  await db`delete from ratings where user_id=${owner} and media_id=any(${db.array(of('show').slice(5).map(({id}) => id))}::uuid[])`;
  await refreshTasteCaches();
  expect((await lent('show')).length).toBeGreaterThan(8);
  expect(await lent('movie')).toHaveLength(0);
  let made = await models();
  await rate(of('movie')[1],2);
  await refreshTasteCaches();
  expect((await models()).movie).not.toBe(made.movie);
  expect((await models()).show).not.toBe(made.show);
  made = await models();
  await rate(of('show')[1],2);
  await refreshTasteCaches();
  expect((await models()).movie).toBe(made.movie);
  const kept = await result();
  expect(await fromScratch()).toEqual(kept);
  for (const title of of('show').slice(0,16)) await rate(title,title.theme === 'heist' ? 5 : 3);
  await refreshTasteCaches();
  expect(await lent('show')).toHaveLength(0);
  made = await models();
  await rate(of('movie')[2],4.5);
  await refreshTasteCaches();
  expect((await models()).show).toBe(made.show);
});
