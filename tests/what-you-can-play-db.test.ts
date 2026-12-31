import {beforeAll, expect, test} from 'bun:test';
import {sql as query} from 'drizzle-orm';
import {getDb, getSql} from '../src/lib/server/db';
import {permittedMediaSources} from '../src/lib/server/queries/media';
import {wholesOf} from '../src/lib/server/queries/whole-show';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
const [user, instance, connection, show, other, season, episode, late, film] = Array.from({length:9}, () => crypto.randomUUID());
const parents = async (id:string) => { const [row] = await getSql()`select show_id,season_id from availability where media_id=${id}`; return [row.show_id, row.season_id]; };
const file = async (media:string) => {
  const db = getSql(), item = crypto.randomUUID();
  await db`insert into provider_items(id,instance_id,external_id,kind,media_id) values (${item},${instance},${item},'file',${media})`;
  await db`insert into availability(user_id,connection_id,provider_item_id,media_id) values (${user},${connection},${item},${media})`;
};

beforeAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  const db = getSql();
  await db`insert into users(id,username) values (${user},'quay')`;
  await db`insert into provider_instances(id,provider,name,base_url) values (${instance},'jellyfin','Home','http://home.invalid')`;
  await db`insert into provider_connections(id,user_id,instance_id,status) values (${connection},${user},${instance},'connected')`;
  await db`insert into media(id,kind,title) values (${show},'show','A'), (${other},'show','B'), (${season},'season','S'), (${episode},'episode','E'), (${late},'episode','L'), (${film},'movie','F')`;
  await db`insert into shows(media_id) values (${show}), (${other})`;
  await db`insert into seasons(media_id,show_id,season_number) values (${season},${show},1)`;
  await db`insert into episodes(media_id,show_id,season_id,season_number,episode_number) values (${episode},${show},${season},1,1)`;
});

run('availability knows the show and season of an episode, whichever comes first', async () => {
  const db = getSql();
  await file(film); await file(episode); await file(late);
  expect(await parents(film)).toEqual([null, null]);
  expect(await parents(episode)).toEqual([show, season]);
  expect(await parents(late)).toEqual([null, null]);
  await db`insert into episodes(media_id,show_id,season_number,episode_number) values (${late},${show},1,2)`;
  expect(await parents(late)).toEqual([show, null]);
  await db`update episodes set show_id=${other}, season_number=4 where media_id=${late}`;
  expect(await parents(late)).toEqual([other, null]);
  await db`delete from media where id=${season}`;
  expect(await parents(episode)).toEqual([show, null]);
  await db`update availability set media_id=${film}, source_id='second' where media_id=${late}`;
  expect(Array.from(await db`select show_id from availability where source_id='second'`)).toEqual([{show_id:null}]);
});

run('makers follow the snapshot, and only change with it', async () => {
  const db = getSql(), makers = async () => Array.from(await db`select studio,network from title_makers order by studio nulls last`);
  await db`insert into metadata_snapshots(media_id,provider,raw) values (${film},'tmdb',${{facts:{studios:[{name:' Pier '},{name:'Second'}],networks:[]}}}::jsonb),
    (${show},'tmdb',${{facts:{networks:[{logo:'/x'}]}}}::jsonb), (${other},'tmdb','{}')`;
  expect(await makers()).toEqual([{studio:'Pier',network:null}, {studio:null,network:''}]);
  await db`update metadata_snapshots set raw=jsonb_set(raw,'{facts,studios}','[{"name":"Dock"}]') where media_id=${film}`;
  await db`update metadata_snapshots set raw='{"facts":{"networks":null}}' where media_id=${show}`;
  expect(await makers()).toEqual([{studio:'Dock',network:null}]);
  await db`delete from media where id=${film}`;
  expect(await makers()).toEqual([]);
});

run('a season that another show has too can be played from both, for as long as they are linked', async () => {
  const db = getSql(), [root, part, partSeason, one] = Array.from({length:4}, () => crypto.randomUUID());
  await db`insert into media(id,kind,title) values (${root},'show','Tide'), (${part},'show','Tide Two'), (${partSeason},'season','S'), (${one},'episode','E')`;
  await db`insert into shows(media_id) values (${root}), (${part})`;
  await db`insert into seasons(media_id,show_id,season_number) values (${partSeason},${part},1)`;
  await db`insert into episodes(media_id,show_id,season_id,season_number,episode_number) values (${one},${part},${partSeason},1,1)`;
  await file(one);
  const playable = async () => new Set((await getDb().execute<{media_id:string}>(permittedMediaSources(user))).map(row => row.media_id)),
    whole = async () => (await getDb().execute<{id:string|null}>(query`select whole.id from availability a ${query.raw(wholesOf('a'))} where a.media_id=${one}`)).flatMap(row => row.id ?? []).sort();
  expect((await playable()).has(root)).toBe(false); expect(await whole()).toEqual([part]);
  await db`insert into show_links(root_id,season_number,part_id,part_season,reason) values (${root},3,${part},1,'fixture')`;
  for (const shown of ['both', 'all']) { await db`update show_links set shown=${shown} where root_id=${root}`; for (const id of [root, part, partSeason, one]) expect((await playable()).has(id)).toBe(true); }
  expect(await whole()).toEqual([root, part].sort());
  // Kept apart, it is only the other one's.
  await db`update show_links set shown='own' where root_id=${root}`;
  expect((await playable()).has(root)).toBe(false);
  await db`update show_links set shown='together' where root_id=${root}`;
  expect((await playable()).has(root)).toBe(true);
  await db`delete from show_links where root_id=${root}`;
  expect((await playable()).has(root)).toBe(false); expect(await whole()).toEqual([part]);
});
