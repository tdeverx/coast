import {afterAll, beforeAll, expect, test} from 'bun:test';
import {closeDb, getSql} from '../src/lib/server/db';
import {genericRecommendationRows, searchableTopics, catalogueTopics, topicHere, topicRows} from '../src/lib/recommendations/generic.server';
import {topicsFor, topicEvidence} from '../src/lib/catalogue/topics.server';
import {libraryData} from '../src/lib/server/queries/library';
import {listGames} from '../src/lib/core/games/service.server';
import {genresOf} from '../src/lib/server/queries/shelf.server';
import {refreshTasteCaches} from '../src/lib/social/taste-cache.server';
import {workTasteFeatures} from '../src/lib/social/work-features.server';
import {feedbackTraits} from '../src/lib/social/taste-feedback';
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
  expect(await sql`select trait, how from taste_statements where user_id=${viewer} order by trait collate "C"`)
    .toEqual([{trait:'genre:fantasy',how:-2}, {trait:'genre:sci-fi',how:2}, {trait:'genre:science fiction',how:-2}]);
  const [show] = await sql`select m.genres,f.features->'tags'->0->>'id' as tag
    from media m join work_features f on f.work_id=m.id where m.id=${shows[0]}`;
  expect(show).toEqual({genres:['Sci-Fi & Fantasy'],tag:'source:0'});
});

const page = async (category:string, kind:string, genre:string) => {
  const url = new URL('https://example.invalid/');
  url.search = new URLSearchParams({category,kind,genre,seed:'sample'}).toString();
  return genericRecommendationRows(viewer,'row',url);
};

run('legacy links and Library agree on confirmed and uncertain halves', async () => {
  const db = getSql();
  await db`with instance as (
    insert into provider_instances(provider,name,base_url) values('jellyfin','Shelf','https://example.invalid') returning id
  ), link as (
    insert into provider_connections(user_id,instance_id,status) select ${viewer},id,'connected' from instance returning id
  ), items as (
    insert into provider_items(instance_id,external_id,media_id,kind)
    select instance.id,m.id::text,m.id,m.kind from media m cross join instance where m.kind='show' returning id,media_id
  ) insert into availability(user_id,connection_id,media_id,provider_item_id,state)
    select ${viewer},link.id,items.media_id,items.id,'available' from items cross join link`;
  const {genres,at} = await genresOf(shows);
  for (const [name,expected] of [['Science fiction',[0,2,3]], ['Fantasy',[1,2,3]]] as const) {
    const visible = new Set(expected.map(i => shows[i]!));
    const answer = await page('screen','show',name);
    expect(answer.total).toBe(3);
    expect(new Set(answer.items.map(item => item.id))).toEqual(visible);
    const classic = await libraryData(viewer, {kind:'show',genre:name === 'Science fiction' ? 'Sci-Fi' : name});
    expect(new Set(classic.items.map(item => item.id))).toEqual(visible);
    for (const title of classic.items) expect(title.topics).toContain(name);
    expect(new Set(shows.filter(id => at(id).includes(genres.indexOf(name))))).toEqual(visible);
  }
  expect(await page('screen','show','Sci-Fi & Fantasy')).toEqual(await page('screen','show','Science fiction'));
  expect(genres).not.toContain('Unlisted subject');
});

run('Time travel is the same theme in a movie, show, book, comic and game', async () => {
  const db = getSql(), [movie,show,book,comic,game] = Array.from({length:5}, () => crypto.randomUUID());
  await db`update users set settings=${{featurePermissions:{book:true,comic:true,game:true}}}::jsonb where id=${viewer}`;
  await db`insert into media(id,kind,title,genres) values
    (${movie},'movie','Seeds of Winter',array['Crime']),(${show},'show','The Quiet Land',array['Sci-Fi & Fantasy'])`;
  await db`insert into games(id,title) values (${game},'An Hour on the Lake')`;
  await db`insert into works(id,category,kind) values (${book},'book','book'), (${comic},'comic','comic')`;
  await db`insert into reading_works(id,provider,external_id,kind,title,source_url,subjects,catalogue_facts) values
    (${book},'openlibrary','OL10001W','book','The Next River','https://example.invalid/',array['Time travel','Private card notes'],'{}'),
    (${comic},'comic-vine','4000-1002','comic','Two Streets','https://example.invalid/','{}','{"comicVine":{"concepts":["Time travel"]}}')`;
  for (const id of [movie, show, game]) {
    await db`insert into work_features(work_id,provider,features) values
      (${id},${id===game ? 'igdb':'tmdb'},'{"tags":[{"id":"example","name":"time travel"}]}')`;
  }
  for (const [category,kind,id] of [['screen','movie',movie],['screen','show',show],['reading','book',book],
    ['reading','comic',comic],['game','game',game]] as const) {
    expect((await page(category,kind,'time travel')).items.map(item => item.id)).toEqual([id]);
  }
  const games = await listGames('',1,{userId:viewer,personal:false,genre:'Time travel'});
  expect(games.items.map(item=>item.id)).toEqual([game]);
  const names = await searchableTopics(viewer);
  expect(names.filter(name => name === 'Time travel')).toHaveLength(1);
  expect(names).not.toContain('Private card notes');
  const shelf = await genresOf([movie,show,book,comic,game]);
  expect(shelf.genres[0]).toBe('Time travel');
  expect(shelf.genres).not.toContain('Private card notes');
  const [editing] = await db`insert into metadata_overrides(media_id,genres) values
    (${movie},array['Harbour noir','Sci-Fi','Science Fiction']) returning genres`;
  const tags = await topicsFor([movie]);
  expect(tags.get(movie)?.names).toEqual(['Harbour noir','Science fiction','Time travel']);
  expect((await page('screen','movie','Crime')).total).toBe(0);
  expect((await page('screen','movie','Harbour noir')).items.map(item => item.id)).toEqual([movie]);
  expect(editing.genres).toEqual(['Harbour noir','Sci-Fi','Science Fiction']);
  await db`update metadata_overrides set genres=array['Harbour noir','Sci-Fi','War & Politics'] where media_id=${movie}`;
  const exact = new URL('https://example.invalid/?category=screen&kind=movie&genre=War+%26+Politics&exact=1');
  expect((await genericRecommendationRows(viewer,'row',exact)).items.map(item => item.id)).toEqual([movie]);
  expect((await page('screen','movie','War & Politics')).items).toEqual([]);
  expect((await workTraits([movie])).get(movie)?.traits).toContain('genre:war & politics');
  const learned = feedbackTraits('movie', (await workTasteFeatures([movie])).get(movie)!);
  expect(learned).toContain('genre:war & politics');
  expect(learned).not.toContain('genre:war');
  expect(learned).not.toContain('tag:politics');
});

run('search, scores and suggestions use the same words without a second bonus for a theme', async () => {
  const viewerId = crypto.randomUUID(), db = getSql();
  await db`insert into users(id,username) values (${viewerId},'Browser')`;
  const genres = await searchableTopics(viewerId);
  expect(genres.filter(name => name === 'Science fiction')).toHaveLength(1);
  expect(genres).not.toContain('Sci-Fi & Fantasy');
  expect(genres).not.toContain('Unlisted subject');
  const groups = await topicEvidence('screen', ['science fiction','fantasy','time travel'], 'show');
  const weights = new Map(groups.flatMap(group => group.ids.map(id => [id,group.genres] as const)));
  expect(shows.map(id => weights.get(id) ?? [])).toEqual([
    ['science fiction'], ['fantasy'], ['science fiction','fantasy'], [],
  ]);
  const all = await catalogueTopics(viewerId, {category:'screen'});
  expect(all.find(entry => entry.genre === 'Fantasy')?.total).toBe(2);
  const voluntary = await topicEvidence('screen', ['fantasy'], 'show', 'Fantasy');
  expect(voluntary.flatMap(entry => entry.ids)).toContain(shows[3]!);
  expect(voluntary.find(entry => entry.ids.includes(shows[3]!))?.genres).toEqual([]);
});

run('shelf and single title resolve the same preferred snapshot and respect an empty override', async () => {
  const db = getSql(), id = crypto.randomUUID();
  await db`insert into media(id,kind,title,genres) values (${id},'movie','Field notes',array['Comedy'])`;
  const has = async (name:string) => (await topicEvidence('screen', [], 'movie', name))
    .some(group => group.ids.includes(id));
  expect(await has('Comedy')).toBe(true);
  await db`insert into metadata_snapshots(media_id,provider,genres,raw) values
    (${id},'tmdb',array['Historical Fiction'],'{}'), (${id},'jellyfin',array['Romcom'],'{}')`;
  const [preferred] = (await topicsFor([id])).get(id)!.names;
  expect(['Historical fiction','Romantic comedy']).toContain(preferred);
  expect(await has(preferred!)).toBe(true);
  expect(await has('Comedy')).toBe(preferred === 'Romantic comedy');
  expect(await has(preferred === 'Historical fiction' ? 'Romantic comedy' : 'Historical fiction')).toBe(false);
  await db`insert into metadata_overrides(media_id,genres) values (${id},'{}')`;
  expect((await topicsFor([id])).get(id)?.names).toEqual([]);
  expect(await has(preferred!)).toBe(false);
  expect(await has('Comedy')).toBe(false);
});

run('a genre counts what its viewer can play, and nothing for anyone else', async () => {
  const sql = getSql(), counted = crypto.randomUUID(), other = crypto.randomUUID();
  await sql`insert into users(id,username) values (${counted},'Counted'),(${other},'Elsewhere')`;
  const [instance] = await sql`insert into provider_instances(provider,name,base_url) values('jellyfin','Counted','https://counted.invalid') returning id`;
  const [connection] = await sql`insert into provider_connections(user_id,instance_id,external_user_id,status) values(${counted},${instance!.id},'counted','connected') returning id`;
  for (const id of shows.slice(0, 2)) {
    const [item] = await sql`insert into provider_items(instance_id,media_id,external_id,kind) values(${instance!.id},${id},${id},'show') returning id`;
    await sql`insert into availability(user_id,connection_id,provider_item_id,media_id) values(${counted},${connection!.id},${item!.id},${id})`;
  }
  // One of the two is about a spaceship, the other about a dragon.
  expect(await topicHere(counted, 'Science fiction')).toEqual({here:[{kind:'show',total:1}],since:undefined});
  expect(await topicHere(other, 'Science fiction')).toEqual({here:[],since:undefined});
  await sql`delete from provider_instances where id=${instance!.id}`;
  await sql`delete from users where id in (${counted},${other})`;
});

run('a topic is made of rows that hold what they say, without what is only perhaps about it or not allowed to them', async () => {
  const db = getSql(), user = crypto.randomUUID();
  await db`insert into users(id,username) values (${user},'Rower')`;
  const add = async (kind: string, genres: string[], tags: string[]) => {
    const id = crypto.randomUUID();
    await db`insert into media(id,kind,title,genres,poster_path,release_date) values (${id},${kind},${'Row ' + id},${db.array(genres,'TEXT')},'/sample','2001-01-01')`;
    await db`insert into external_ids(media_id,provider,kind,value) values (${id},'tmdb',${kind},${id})`.catch(() => {});
    await db`insert into work_features(work_id,provider,features) values (${id},'tmdb',${{tags:tags.map((name,i) => ({name,id:'row:'+i}))}}::jsonb)`;
    return id;
  };
  const western = [await add('movie',['Western'],['heist']), await add('movie',['Western'],['heist']), await add('show',['Western'],['heist'])];
  const fantasy = await Promise.all([1,2,3].map(() => add('show',['Sci-Fi & Fantasy'],['heist'])));
  await Promise.all([1,2,3].map(() => add('movie',['Comedy'],['bank robbery','heist'])));
  const {rows} = await topicRows(user,'heist');
  expect(rows).toContainEqual({genre:'Western',also:'Heists'});
  expect(rows).toContainEqual({genre:'Comedy',also:'Heists'});
  expect(rows.map(({genre}) => genre)).not.toContain('Fantasy');
  const url = new URL('https://example.invalid/?category=screen&genre=Western&also=Heists&seed=sample');
  const answer = await genericRecommendationRows(user,'row',url);
  expect(new Set(answer.items.map(item => item.id))).toEqual(new Set(western));
  url.searchParams.set('genre','Fantasy');
  expect((await genericRecommendationRows(user,'row',url)).total).toBe(0);
  expect(fantasy).toHaveLength(3);
  await db`insert into taste_statements(user_id,trait,name,how) values (${user},'genre:western','Western',2)`;
  expect((await topicRows(user,'Heists')).rows[0]).toEqual({genre:'Western',also:'Heists'});
  await db`update taste_statements set how=-2 where user_id=${user}`;
  expect((await topicRows(user,'Heists')).rows.at(-1)).toEqual({genre:'Western',also:'Heists'});
  expect(await topicRows(user,'Sci-Fi & Fantasy')).toEqual({rows:[]});
});
