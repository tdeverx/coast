import {beforeAll, expect, test} from 'bun:test';
import {getSql} from '../src/lib/server/db';
import {collectionIds, workAssessments} from '../src/lib/collection/query.server';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
const user = crypto.randomUUID(), kinds = ['movie', 'show', 'season', 'episode', 'collection'];
const names = ['Box', 'Inner', 'Boxed', 'Lone', 'Unseen', 'Watched show', 'Season', 'Seen', 'Other', 'Special', 'Kept show', 'Kept season', 'Kept episode', 'Rated', 'Whole', 'Part', 'Part season', 'Part episode'] as const;
const id = Object.fromEntries(names.map(name => [name, crypto.randomUUID()])) as Record<typeof names[number], string>;

beforeAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  const db = getSql(), add = async (kind:string, ...all:(typeof names[number])[]) => { for (const name of all) await db`insert into media(id,kind,title) values (${id[name]},${kind},${name})`; };
  await db`insert into users(id,username) values (${user},'quay')`;
  await add('collection', 'Box', 'Inner'); await add('movie', 'Boxed', 'Lone', 'Unseen', 'Rated'); await add('show', 'Watched show', 'Kept show', 'Whole', 'Part');
  await add('season', 'Season', 'Kept season', 'Part season'); await add('episode', 'Seen', 'Other', 'Special', 'Kept episode', 'Part episode');
  for (const show of ['Watched show', 'Kept show', 'Whole', 'Part'] as const) await db`insert into shows(media_id) values (${id[show]})`;
  for (const [season, show] of [['Season', 'Watched show'], ['Kept season', 'Kept show'], ['Part season', 'Part']] as const) await db`insert into seasons(media_id,show_id,season_number) values (${id[season]},${id[show]},1)`;
  for (const [episode, show, season, number] of [['Seen', 'Watched show', 'Season', 1], ['Other', 'Watched show', 'Season', 2], ['Kept episode', 'Kept show', 'Kept season', 1], ['Part episode', 'Part', 'Part season', 1]] as const)
    await db`insert into episodes(media_id,show_id,season_id,season_number,episode_number) values (${id[episode]},${id[show]},${id[season]},1,${number})`;
  await db`insert into episodes(media_id,show_id,season_number,episode_number,is_special) values (${id.Special},${id['Kept show']},0,1,true)`;
  await db`insert into media_relationships(parent_id,child_id,kind) values (${id.Box},${id.Inner},'collection'), (${id.Inner},${id.Boxed},'collection')`;
  await db`insert into tracking_state(user_id,media_id,collected) values (${user},${id.Box},true), (${user},${id['Kept show']},true), (${user},${id.Lone},true)`;
  await db`insert into tracking_state(user_id,media_id,watched) values (${user},${id.Seen},true), (${user},${id['Part episode']},true)`;
  await db`insert into ratings(user_id,media_id,value) values (${user},${id.Rated},4)`;
});

const named = (ids:string[]) => names.filter(name => ids.includes(id[name]));
/** What the Collection itself gives a reason for. */
const reasoned = async () => named((await workAssessments(user, user, names.map(name => id[name]))).filter(one => one.reasons.length).map(one => one.id));

run('the ids of a Collection are those the Collection itself has a reason for', async () => {
  const ids = named(await collectionIds(user, 'screen', kinds));
  expect(ids).toEqual(['Box', 'Inner', 'Boxed', 'Lone', 'Watched show', 'Season', 'Seen', 'Kept show', 'Kept season', 'Kept episode', 'Rated', 'Part', 'Part season', 'Part episode']);
  expect(ids).toEqual(await reasoned());
  expect(named(await collectionIds(user, 'screen', ['movie']))).toEqual(['Boxed', 'Lone', 'Rated']);
  expect(await collectionIds(user, 'music', ['album'])).toEqual([]);
});

run('a show that is only shown as a season of another is that show here', async () => {
  await getSql()`insert into show_links(root_id,season_number,part_id,part_season,reason,shown) values (${id.Whole},2,${id.Part},1,'fixture','together')`;
  const shows = named(await collectionIds(user, 'screen', ['show']));
  expect(shows).toEqual(['Watched show', 'Kept show', 'Whole']);
  expect(shows).toEqual((await reasoned()).filter(name => shows.includes(name) || name === 'Part'));
});
