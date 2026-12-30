import { expect, test } from 'bun:test';
import { getDb, getSql } from '../src/lib/server/db';
import { cardTastePublication, refreshTasteCaches, scheduleTasteRefresh, updateTasteSchedule } from '../src/lib/social/taste-cache.server';
import { personalModel, selectedItemMatches } from '../src/lib/social/taste-personal-match.server';
import { keepTaste, refuse, sayTaste, suggested } from '../src/lib/social/taste-said.server';
import { recommendationRows } from '../src/lib/recommendations/query.server';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;

run('personal feedback queues once, trains only its owner and is removed on undo', async () => {
  const sql = getSql();
  const user = crypto.randomUUID();
  const other = crypto.randomUUID();
  await sql`insert into users(id,username) values(${user},'fictional-reader'),(${other},'other-reader')`;
  const ids = Array.from({length:24}, () => crypto.randomUUID());
  const [favourite, outside, skipped, newTrait] = ids.slice(20);
  const labels = ids.map((id,i) => ({id, title:'Tale '+i, stars:i < 20 ? i < 3 || i % 3 ? 5 : 3.5 : null,
    studio:i < 3 || id === favourite ? 'Paper Moon' : 'Maker '+i,
    tag:i < 3 || id === favourite || id === outside ? 'Anime' : id === skipped || id === newTrait ? 'Ghosts' : 'Adventure'}));
  await sql`insert into media(id,kind,title,genres,poster_path)
    select id,'movie',title,array['Drama'],'/made-up' from jsonb_to_recordset(${JSON.stringify(labels)}::text::jsonb) t(id uuid,title text)`;
  await sql`insert into work_features(work_id,provider,features)
    select id,'tmdb',jsonb_build_object('tags',jsonb_build_array(jsonb_build_object('id','provider-'||tag,'name',tag)))
    from jsonb_to_recordset(${JSON.stringify(labels)}::text::jsonb) t(id uuid,tag text)`;
  await sql`insert into metadata_snapshots(media_id,provider,raw)
    select id,'tmdb',jsonb_build_object('facts',jsonb_build_object('studios',jsonb_build_array(jsonb_build_object('name',studio))))
    from jsonb_to_recordset(${JSON.stringify(labels)}::text::jsonb) t(id uuid,studio text)`;
  await sql`insert into ratings(user_id,media_id,value)
    select ${user},id,stars from jsonb_to_recordset(${JSON.stringify(labels)}::text::jsonb) t(id uuid,stars real) where stars is not null`;
  const pending = () => sql`select id,payload from outbox_actions where kind='taste.refresh' and state='pending'`;
  const published = async () => (await selectedItemMatches(user, [favourite, outside, skipped, newTrait], true));
  const shown = async () => (await recommendationRows(user, 'recommendations', new URL('http://test/?category=screen'))).items.map(item => item.id);
  await refreshTasteCaches();
  const before = await published();
  const unchanged = await cardTastePublication(other);
  const current = await cardTastePublication(user);
  const old = before.get(outside)!;
  expect(old.score!).toBeGreaterThan(50);
  expect(old.reasons?.some(r => r.trait === 'genre:drama')).toBe(true);
  // A recent run must not delay a new declaration by the ordinary interval.
  await sql`insert into outbox_actions(user_id,kind,state,payload) values(${user},'taste.refresh','succeeded','{}')`;
  await sayTaste(user, 'tag:anime', -2);
  expect(await pending()).toHaveLength(1);
  // A click queues the next fit without taking the last safe score or
  // the rest of the correction menu away, including on a new request.
  const updating = (await published()).get(outside)!;
  expect(updating).toMatchObject({pending:true, score:old.score});
  expect(updating.reasons?.some(r => r.trait === 'genre:drama')).toBe(true);
  expect((await selectedItemMatches(user,[outside])).get(outside)).toMatchObject({pending:true,score:old.score});
  const first = await cardTastePublication(user);
  expect(first?.scope).toBe(current?.scope);
  expect(first?.revision).not.toBe(current?.revision);
  await keepTaste(user, 'tag:anime');
  expect(await cardTastePublication(user)).not.toEqual(first);
  await refuse(user, skipped, true);
  const last = await cardTastePublication(user);
  await refuse(user, skipped, true);
  expect(await cardTastePublication(user)).toEqual(last);
  expect(await pending()).toHaveLength(1);
  expect(await cardTastePublication(other)).toEqual(unchanged);
  expect(await suggested(user, [{id:skipped}])).toEqual([]);
  expect(await suggested(other, [{id:skipped}])).toHaveLength(1);
  expect((await refreshTasteCaches()).refreshed).toBe(1);
  const model = await personalModel(user, 'movie');
  expect(model?.ratings).toBe(20);
  expect(model?.statements?.['tag:anime']).toBeDefined();
  expect((await personalModel(other, 'movie'))?.statements).toBeUndefined();
  const [fold] = await sql`select m.model->'affinities' as traits
    from user_taste_match_members t join user_taste_match_models m using(user_id,medium,fold)
    where t.user_id=${user} and t.root=${skipped}`;
  expect(JSON.stringify(fold.traits)).not.toContain('provider-Ghosts');
  expect(model!.affinities.find(t => t.id === 'provider-Ghosts')).toMatchObject({rated:0, contradicting:[]});
  const after = await published();
  expect(after.get(skipped)?.withheld).toBe(true);
  expect(after.get(outside)?.score!).toBeLessThan(50);
  expect(after.get(outside)?.pending).toBe(false);
  expect(after.get(favourite)?.score!).toBeGreaterThanOrEqual(80);
  expect(after.get(newTrait)?.score!).toBeLessThan(before.get(newTrait)!.score!);
  const warm = await sql`select work_id,score,breakdown from user_taste_scores where user_id=${user} and work_id in (${favourite},${outside},${newTrait})`;
  expect(warm).toHaveLength(3);
  for (const row of warm) {
    expect(row.breakdown.trained).toBe(true);
    expect(row.score).toBe(after.get(row.work_id)?.score);
  }
  expect(await shown()).toContain(favourite);
  expect(await shown()).not.toContain(outside);
  expect(await shown()).not.toContain(skipped);
  await sql`delete from outbox_actions where kind='taste.refresh' and state='pending'`;
  await refuse(user, skipped, false);
  expect(await pending()).toHaveLength(1);
  expect(await personalModel(user, 'movie')).toBeNull();
  await sayTaste(user, 'tag:anime', 2);
  const changed = (await published()).get(outside)!;
  expect(changed).toMatchObject({pending:true,score:after.get(outside)!.score});
  expect(changed.reasons?.some(r => r.how === -2)).toBe(false);
  await sayTaste(user, 'tag:anime', null);
  await refreshTasteCaches();
  expect(await published()).toEqual(before);
  expect(await cardTastePublication(other)).toEqual(unchanged);
  // The history contains Adventure as a tag. The new movie has it only as a
  // genre, so the provider ids have no overlap. The show still needs cold start.
  const newMovie = crypto.randomUUID();
  const newShow = crypto.randomUUID();
  await sql`insert into media(id,kind,title,genres,poster_path) values
    (${newMovie},'movie','Hidden Cove',array['Adventure'],'/cove'),
    (${newShow},'show','Lost Lantern',array['Adventure'],'/lantern')`;
  await sayTaste(user, 'genre:adventure', 1);
  await refreshTasteCaches();
  const mixed = await selectedItemMatches(user, [newMovie, newShow]);
  const [stored] = await sql`select score from user_taste_scores where user_id=${user} and work_id=${newMovie}`;
  expect(mixed.get(newMovie)?.score!).toBeGreaterThan(50);
  expect(stored?.score).toBe(mixed.get(newMovie)?.score);
  expect(mixed.get(newShow)).toMatchObject({pending:false, learned:null, score:64});
  expect(await shown()).toContain(newMovie);
  // An edit just after this user was published cannot be included in the
  // running job. It must get the next backlog check without a second worker.
  await sql`delete from outbox_actions where kind='taste.refresh' and state='succeeded'`;
  await sql`update outbox_actions set state='running' where kind='taste.refresh' and state='pending'`;
  await sayTaste(user, 'genre:adventure', 2);
  expect(await pending()).toHaveLength(0);
  await sql`update outbox_actions set state='succeeded',updated_at=now()-interval '2 minutes' where kind='taste.refresh' and state='running'`;
  expect((await getDb().transaction(tx => scheduleTasteRefresh(tx))).queued).toBe(1);
  await sql`delete from outbox_actions where kind='taste.refresh' and state='pending'`;
  await updateTasteSchedule({enabled:false});
  await sayTaste(user, 'genre:drama', 2);
  expect(await pending()).toHaveLength(0);
});
