import {beforeAll, expect, test} from 'bun:test';
import {getSql} from '../src/lib/server/db';
import {knownPeople, localPeople} from '../src/lib/catalogue/screen-credits.server';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
const viewer = crypto.randomUUID();
const [film, series, episode] = Array.from({length:3}, () => crypto.randomUUID());
const listed = () => getSql()<{work_id:string; id:string; role:string; name:string; portrait:string|null}[]>`
  select work_id, person_id::text as id, role, name, portrait from screen_credits order by work_id=${film} desc, person_id, role, portrait nulls last`;
const said = async () => Array.from(await listed(), ({id, role, name}) => `${id} ${role} ${name}`);

beforeAll(async () => {
  if (process.env.COAST_DB_TEST !== '1') return;
  const db = getSql();
  await db`insert into users(id,username) values (${viewer},'harbour')`;
  await db`insert into media(id,kind,title) values (${film},'movie','Slow Harbour'), (${series},'show','Loud Harbour'), (${episode},'episode','Pilot')`;
});

run('the list follows the snapshots and taste features it comes from', async () => {
  const db = getSql();
  await db`insert into metadata_snapshots(media_id,provider,raw) values
    (${film},'tmdb',${{cast:[{id:11,name:' Ásta Vale ',portrait:'/face'},{id:11,name:'Twice Vale'},{id:'x',name:'No number'},{id:12,name:''}],
      facts:{credits:[{id:'11',name:'Ásta Vale',role:'Director'},{id:'13',name:'Sound Person',role:'Composer'}]}}}::jsonb),
    (${episode},'tmdb',${{cast:[{id:14,name:'Guest Star'}]}}::jsonb), (${series},'other',${{cast:[{id:15,name:'Elsewhere'}]}}::jsonb)`;
  expect(await said()).toEqual(['11 Actor Ásta Vale', '11 Director Ásta Vale', '13 Crew Sound Person']);
  await db`insert into work_features(work_id,provider,features) values (${series},'tmdb',${{cast:[{id:'tmdb:21',name:'Ori Lake'},{id:'trakt:22',name:'Other'}],directors:null}}::jsonb)`;
  expect(await said()).toEqual(['11 Actor Ásta Vale', '11 Director Ásta Vale', '13 Crew Sound Person', '21 Actor Ori Lake']);
  // Everything else about a snapshot can change without touching the list.
  const before = await db`select xmin::text as at from screen_credits order by 1`;
  await db`update metadata_snapshots set raw=raw||'{"detailLoaded":true}'::jsonb, updated_at=now() where media_id=${film}`;
  expect(Array.from(await db`select xmin::text as at from screen_credits order by 1`)).toEqual(Array.from(before));
  await db`update metadata_snapshots set raw=jsonb_set(raw,'{cast}','[{"id":16,"name":"New Lead"}]') where media_id=${film}`;
  await db`update work_features set features='{"directors":[{"id":"tmdb:21","name":"Ori Lake"}]}' where work_id=${series}`;
  expect(await said()).toEqual(['11 Director Ásta Vale', '13 Crew Sound Person', '16 Actor New Lead', '21 Director Ori Lake']);
  await db`delete from work_features where work_id=${series}`;
  await db`delete from metadata_snapshots where media_id=${film}`;
  expect(await said()).toEqual([]);
});

run('people are found by any part of their name, whole names first and special characters as they are', async () => {
  const db = getSql();
  await db`insert into metadata_snapshots(media_id,provider,raw) values
    (${film},'tmdb',${{cast:[{id:31,name:'Mara Olin'},{id:32,name:'Olin'},{id:33,name:'Olina 50%'}]}}::jsonb), (${series},'tmdb',${{cast:[{id:31,name:'Mara Olin'}]}}::jsonb)`;
  const find = async (text:string, limit = 40) => (await localPeople(viewer,{text,limit})).map(({name, many}) => [name, many]);
  expect(await find('olin')).toEqual([['Olin',1],['Olina 50%',1],['Mara Olin',2]]);
  expect(await find('olin', 1)).toEqual([['Olin',1]]);
  expect(await find('50%')).toEqual([['Olina 50%',1]]);
  expect(await find('5_%')).toEqual([]);
  await db`insert into ratings(user_id,media_id,value) values (${viewer},${film},4)`;
  expect(await find('mara')).toEqual([['Mara Olin',6]]);
  expect((await localPeople(viewer,{sample:[series],limit:5})).map(({id, title}) => [id, title])).toEqual([['31','Loud Harbour']]);
  expect(Array.from(await knownPeople(viewer,{names:['mara olin'],ids:['33','not a number']}))).toEqual([
    {id:'31',name:'Mara Olin',maker:false,visible:true,title:'Loud Harbour'}, {id:'33',name:'Olina 50%',maker:false,visible:true,title:'Slow Harbour'}]);
  await db`delete from media where id=${film}`;
  expect(await said()).toEqual(['31 Actor Mara Olin']);
});
