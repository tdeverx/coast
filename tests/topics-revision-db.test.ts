import {beforeAll, expect, test} from 'bun:test';
import {getSql} from '../src/lib/server/db';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
const film = crypto.randomUUID();
const revision = async () => Number((await getSql()`select revision from content_revisions where scope='global' and domain='topics'`)[0]?.revision ?? 0);
/** Whether running this counts as a change to the shared list of genres and tags. */
const counts = async (change: () => Promise<unknown>) => { const before = await revision(); await change(); return await revision() !== before; };

beforeAll(async () => { if (process.env.COAST_DB_TEST === '1') await getSql()`insert into media(id,kind,title,genres) values (${film},'movie','Quay','{Drama}')`; });

run('only titles, genres and tags count as a change to the list of topics', async () => {
  const db = getSql();
  const snapshot = (genres: string, raw: object) => db`insert into metadata_snapshots(media_id,provider,title,genres,raw) values (${film},'tmdb','Quay',${genres}::text[],${raw}::jsonb)
    on conflict (media_id,provider,coalesce(instance_id,'00000000-0000-0000-0000-000000000000'::uuid),language,region) do update set genres=excluded.genres,raw=excluded.raw,updated_at=now()`;
  const features = (value: object) => db`insert into work_features(work_id,provider,features) values (${film},'tmdb',${value}::jsonb)
    on conflict (work_id,provider) do update set features=excluded.features`;
  expect(await counts(() => snapshot('{Crime}', {}))).toBe(true);
  expect(await counts(() => snapshot('{Crime}', {detailLoaded:true}))).toBe(false);
  expect(await counts(() => snapshot('{Crime,Drama}', {detailLoaded:true}))).toBe(true);
  expect(await counts(() => features({tags:[{name:'harbour'}]}))).toBe(true);
  expect(await counts(() => features({tags:[{name:'harbour'}], cast:[{id:'tmdb:1',name:'A'}]}))).toBe(false);
  expect(await counts(() => features({tags:[]}))).toBe(true);
  expect(await counts(() => db`update media set title='Quayside', updated_at=now() where id=${film}`)).toBe(false);
  expect(await counts(() => db`update media set genres='{Comedy}' where id=${film}`)).toBe(true);
  expect(await counts(() => db`insert into metadata_overrides(media_id,genres) values (${film},'{Noir}')`)).toBe(true);
  expect(await counts(() => db`delete from media where id=${film}`)).toBe(true);
});
