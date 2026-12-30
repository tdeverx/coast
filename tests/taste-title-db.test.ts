import {beforeAll,beforeEach,expect,test} from 'bun:test';
import {getSql} from '../src/lib/server/db';
import {track} from '../src/lib/core/tracking/service.server';
import {recommendationRows} from '../src/lib/recommendations/query.server';
import {selectionPinned} from '../src/lib/server/queries/lists';
import {profileTop} from '../src/lib/profile/top.server';
import {interestWorks} from '../src/lib/recommendations/interests.server';
import {refuse,refusals,suggested,tasteAnswers} from '../src/lib/social/taste-said.server';
import {familyFold} from '../src/lib/social/taste-personal-evidence.server';
import {answerTitle} from '../src/lib/social/title-taste.server';
import {refreshTasteCaches} from '../src/lib/social/taste-cache.server';
import {personalModel,selectedItemMatches} from '../src/lib/social/taste-personal-match.server';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
const [owner,friend,first,second,last] = Array.from({length:5}, () => crypto.randomUUID());
const mine = async () => (await tasteAnswers(owner)).titles;
const picks = () => suggested(owner,[{id:first},{id:second}]);
const pins = async (viewer:string) => {
  const top = await profileTop(viewer,'lantern');
  if (top.closed) throw new Error('Missing profile');
  return top.favourites.map(item => item.id);
};

beforeAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  const db = getSql();
  await db`insert into users(id,username,password_hash,settings) values
    (${owner},'lantern','fixture','{"social":{"audience":"friends"}}'),(${friend},'mist','fixture','{}')`;
  await db`insert into friendships(user_a,user_b,requested_by,state)
    values(least(${owner}::uuid,${friend}::uuid),greatest(${owner}::uuid,${friend}::uuid),${owner},'accepted')`;
  for (const [n,id] of [first,second,last].entries()) {
    await db`insert into media(id,kind,title,genres,poster_path)
      values(${id},'movie',${'Glass Lantern '+n},array['Drama'],'/lantern')`;
    await db`insert into movies(media_id) values(${id})`;
  }
});

beforeEach(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  const db = getSql();
  await db`delete from tracking_state`;
  await db`delete from ratings`;
  await db`delete from title_taste`;
  await db`delete from not_interested`;
});

run('existing pins keep their order and profile visibility while negative feedback stays private',async () => {
  const db = getSql();
  await db`insert into tracking_state(user_id,media_id,favourite,updated_at) values
    (${owner},${first},true,now()-interval '2 days'),(${owner},${second},true,now())`;
  const old = await pins(owner);
  expect(old).toEqual([second,first]);
  const shared = await pins(friend);
  const providerSeeds = await interestWorks(null);
  expect(providerSeeds).toHaveLength(0);
  expect(await mine()).toEqual({});
  await answerTitle(owner,first,-1);
  await answerTitle(owner,last,2);
  expect(await mine()).toEqual({[first]:-1,[last]:2});
  expect((await tasteAnswers(friend)).titles).toEqual({});
  expect(await pins(owner)).toEqual(old);
  expect(await selectionPinned(owner,[first,second])).toBe(true);
  expect(await selectionPinned(owner,[first,last])).toBe(false);
  expect(await selectionPinned(friend,[first,second])).toBe(false);
  expect(await pins(friend)).toEqual(shared);
  expect(await interestWorks(null)).toEqual(providerSeeds);
  const seeds = await interestWorks(owner);
  expect(seeds.map(w => w.id)).toEqual([last]);
  expect(await db`select * from tracking_events`).toHaveLength(0);
  expect(await db`select * from ratings`).toHaveLength(0);
  await answerTitle(owner,first,2);
  await db`update tracking_state set favourite=false where media_id=${first}`;
  expect(await pins(owner)).toEqual([second]);
  expect((await mine())[first]).toBe(2);
});

run('Hate and old refusals hide exactly one title, switch in place and undo without erasing a newer choice',async () => {
  const db = getSql();
  await db`insert into not_interested(user_id,work_id) values (${owner},${first})`;
  expect((await refusals(owner)).ids).toEqual([first]);
  expect(await mine()).toEqual({[first]:'not'});
  expect(await picks()).toEqual([{id:second}]);
  expect(await answerTitle(owner,first,-2)).toEqual({before:'not',how:-2});
  expect((await refusals(owner)).ids).toEqual([]);
  expect(await picks()).toEqual([{id:second}]);
  const {before} = await answerTitle(owner,first,'not');
  expect(before).toBe(-2);
  expect(await answerTitle(owner,first,before,'not')).toMatchObject({how:-2});
  await refuse(owner,first,false);
  expect(await mine()).toEqual({[first]:-2});
  await refuse(owner,first,true);
  await answerTitle(owner,first,1);
  expect(await answerTitle(owner,first,before,'not')).toMatchObject({how:1});
  expect(await picks()).toHaveLength(2);
  await answerTitle(owner,first,null,1);
  expect(await mine()).toEqual({});
});

run('two tabs cannot leave a title in both stores',async () => {
  const db = getSql();
  const [turnedDown,loved] = await Promise.all([answerTitle(owner,first,'not'),answerTitle(owner,first,2)]);
  const final = loved.before === 'not' ? 2 : 'not';
  expect(turnedDown.before ?? loved.before).toBe(final === 2 ? 'not' : 2);
  expect(await mine()).toEqual({[first]:final});
  const stored = await db`select work_id from title_taste union all select work_id from not_interested`;
  expect(stored).toHaveLength(1);
});

run('answering an untracked title keeps its prediction independent without dropping unrelated ratings in the same fold', async () => {
  const db = getSql();
  let rated = crypto.randomUUID();
  while (familyFold(rated) !== familyFold(first)) rated = crypto.randomUUID();
  await db`insert into media(id,kind,title,genres) values(${rated},'movie','Harbour Lights',array['Drama'])`;
  await db`insert into movies(media_id) values(${rated})`;
  await db`insert into ratings(user_id,media_id,value) values(${owner},${rated},5)`;
  const read = async () => {
    await refreshTasteCaches();
    const hit = (await selectedItemMatches(owner,[first],true)).get(first)!;
    return { score:hit.score, confidence:hit.confidence, signals:hit.signals };
  };
  const before = await read();
  expect(before.score!).toBeGreaterThan(50);
  await answerTitle(owner,first,2);
  expect(await read()).toEqual(before);
  await answerTitle(owner,first,-2);
  expect(await read()).toEqual(before);
  await answerTitle(owner,first,null);
  await answerTitle(owner,second,-1);
  const other = await read();
  expect(other.score!).toBeLessThan(before.score!);
  await answerTitle(owner,first,1);
  expect(await read()).toEqual(other);
  await answerTitle(owner,first,null);
  await db`insert into tracking_state(user_id,media_id,favourite) values(${owner},${first},true)`;
  const pinned = await read();
  await answerTitle(owner,first,-1);
  expect(await read()).toEqual(pinned);
});

run('only one private opinion trains per work, with real stars above answers and pins ignored',async () => {
  const db = getSql();
  const fit = async () => {
    await refreshTasteCaches();
    return (await personalModel(owner,'movie'))!;
  };
  await answerTitle(owner,first,2);
  const love = await fit();
  expect(love.ratings).toBe(0);
  const read = await selectedItemMatches(owner,[first,second]);
  expect(read.get(first)?.score).toBeNull();
  expect(read.get(second)?.score!).toBeGreaterThan(50);
  expect(await db`select work_id from user_taste_scores where user_id=${owner} and work_id=${second}`).toHaveLength(1);
  await answerTitle(owner,first,-1);
  const dislike = await fit();
  expect((await selectedItemMatches(owner,[second])).get(second)?.score!).toBeLessThan(50);
  await db`insert into tracking_state(user_id,media_id,favourite) values(${owner},${first},true)`;
  expect(await fit()).toEqual(dislike);
  const [summary] = await db`select profile from user_taste_profiles where user_id=${owner} and medium='movie'`;
  expect(summary.profile.explicitWorks).toBe(0);
  await db`insert into ratings(user_id,media_id,value) values(${owner},${first},5)`;
  const rated = await fit();
  expect(rated.ratings).toBe(1);
  expect((await interestWorks(owner))[0]).toMatchObject({id:first,weight:5});
  await answerTitle(owner,first,null);
  await db`update tracking_state set favourite=false`;
  expect(await fit()).toEqual(rated);
});

run('pinning and unpinning change the shelf but neither the match nor recommendations',async () => {
  const db = getSql();
  await db`insert into ratings(user_id,media_id,value) values(${owner},${last},5)`;
  // This candidate reaches the row only through the learned match.
  await db`update media set genres=array['Adventure'] where id=${first}`;
  const anchors = [crypto.randomUUID(),crypto.randomUUID()];
  for (const id of anchors) {
    await db`insert into media(id,kind,title) values(${id},'movie','Paper Lantern')`;
    await db`insert into ratings(user_id,media_id,value) values(${owner},${id},5)`;
  }
  for (const id of [first,last,...anchors]) {
    await db`insert into work_features(work_id,provider,features)
      values(${id},'tmdb','{"cast":[{"id":"tmdb:925","name":"Lane Tide","order":0}],"tags":[{"id":"tmdb:surf","name":"Surfing"}]}')`;
  }
  const read = async () => {
    const matches = await selectedItemMatches(owner,[first,second],true);
    const row = await recommendationRows(owner,'recommendations',new URL('http://test/?category=screen&seed=lantern'));
    return {
      row:row.items.map(item => item.id),
      cards:[...matches].map(([id,{score,confidence}]) => ({id,score,confidence})),
      shortlist:await db`select work_id,score,confidence from user_taste_scores where user_id=${owner} order by work_id`,
      own:await interestWorks(owner),shared:await interestWorks(null),
    };
  };
  await refreshTasteCaches();
  const before = await read();
  expect(before.row).toContain(first);
  expect(before.cards.find(card => card.id === first)?.score!).toBeGreaterThan(50);
  const model = await personalModel(owner,'movie');
  for (const value of [true,false]) {
    await track(owner,{mediaId:first,action:'favourite',value});
    expect(await pins(owner)).toEqual(value ? [first] : []);
    expect(await read()).toEqual(before);
    await refreshTasteCaches();
    expect(await read()).toEqual(before);
    expect(await personalModel(owner,'movie')).toEqual(model);
  }
});

run('a pin never makes an older watchlist seed appear more recent',async () => {
  await track(owner,{mediaId:second,action:'watchlist',value:true});
  const own = await interestWorks(owner);
  const shared = await interestWorks(null);
  expect(own[0]).toMatchObject({id:second,weight:1});
  for (const value of [true,false]) {
    await track(owner,{mediaId:second,action:'favourite',value});
    expect(await interestWorks(owner)).toEqual(own);
    expect(await interestWorks(null)).toEqual(shared);
  }
});
