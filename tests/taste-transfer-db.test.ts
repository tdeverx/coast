import { expect, test } from 'bun:test';
import { getSql } from '../src/lib/server/db';
import { refreshTasteCaches } from '../src/lib/social/taste-cache.server';
import { personalModel, selectedItemMatches } from '../src/lib/social/taste-personal-match.server';
import { recommendationRows } from '../src/lib/recommendations/query.server';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;

run('only an empty enabled medium can use the owner’s shared topics, including on a provider-only refresh', async () => {
  const sql = getSql();
  const owner = crypto.randomUUID();
  const other = crypto.randomUUID();
  const book = crypto.randomUUID();
  const next = crypto.randomUUID();
  await sql`insert into system_settings(key,value) values('coast','{"experimentalBooks":true}')
    on conflict(key) do update set value=excluded.value`;
  await sql`insert into users(id,username) values(${owner},'paper-reader'),(${other},'second-reader')`;
  for (const kind of ['movie','show']) {
    const ids = Array.from({length:16}, () => crypto.randomUUID());
    await sql`insert into media(id,kind,title,genres,poster_path)
      select id,${kind},'Paper moon '||n,array[case when n>4 then 'Drama' when ${kind}='movie' then 'SciFi'
      else 'Science Fiction' end],'/cover' from unnest(${sql.array(ids,'UUID')}::uuid[]) with ordinality t(id,n)`;
    await sql`insert into ratings(user_id,media_id,value)
      select ${owner},id,case when n<=4 then 5 else 2 end from unnest(${sql.array(ids,'UUID')}::uuid[]) with ordinality t(id,n)`;
  }
  await sql`insert into works(id,category,kind) values(${book},'book','book'),(${next},'book','book')`;
  await sql`insert into reading_works(id,provider,external_id,kind,title,source_url,subjects,release_date,cover_url)
    select id,'openlibrary','OL'||n||'W','book','Tides '||n,'https://fictional.invalid/'||n,array['Sci-Fi'],
      date '2020-01-01','https://fictional.invalid/cover' from unnest(${sql.array([book,next],'UUID')}::uuid[]) with ordinality t(id,n)`;
  const read = async (viewer:string) => (await selectedItemMatches(viewer,[book])).get(book);
  const row = async () => (await sql`select score,confidence from user_taste_scores where user_id=${owner} and work_id=${book}`)[0];
  await refreshTasteCaches();
  const cold = await read(owner);
  expect(cold?.score).toBeGreaterThan(50);
  expect(cold?.confidence).toBeGreaterThan(0);
  expect(cold?.confidence).toBeLessThan(50);
  expect(await row()).toMatchObject({score:cold!.score, confidence:cold!.confidence});
  expect((await read(other))?.score).toBeNull();
  const list = await recommendationRows(owner,'recommendations',new URL('http://test/?category=reading'));
  expect(list.items.map(item=>item.id)).toContain(book);
  await sql`update user_taste_profiles set shortlist_revision='old' where user_id=${owner}`;
  await refreshTasteCaches();
  expect((await row())?.score).toBe(cold!.score);
  // A profile newly restricted to rated titles must also lose a topic
  // learned from uncategorised films, even while the old model is cached.
  await sql`insert into home_profiles(owner_id, member_id, hide_unrated) values(${other},${owner},true)`;
  expect(await personalModel(owner,'book')).toBeNull();
  await refreshTasteCaches();
  expect((await personalModel(owner,'book'))?.shared).toBeUndefined();
  await sql`delete from home_profiles where member_id=${owner}`;
  await refreshTasteCaches();
  expect((await read(owner))?.score).toBe(cold!.score);
  // Withdrawing a source takes effect before the next worker run.
  await sql`update users set settings='{"features":{"screen":false}}' where id=${owner}`;
  expect((await read(owner))?.score).toBeNull();
  await refreshTasteCaches();
  expect((await read(owner))?.score).toBeNull();
  await sql`update users set settings='{}' where id=${owner}`;
  await sql`insert into ratings(user_id,media_id,value) values(${owner},${book},1)`;
  await refreshTasteCaches();
  expect((await personalModel(owner,'book'))?.shared).toBeUndefined();
  expect((await selectedItemMatches(owner,[next])).get(next)?.score!).toBeLessThan(50);
});
