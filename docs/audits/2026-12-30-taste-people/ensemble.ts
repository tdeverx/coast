// Separate synthetic load test. Run from either checkout, without editing
// the frozen viewer harness. Requires a local disposable PostgreSQL instance.
import {heapStats} from 'bun:jsc';
import {withCatalogue} from './scratch';
import {catalogue, fixtures, type Title} from '../2026-12-30-taste-viewers/fixtures';

await withCatalogue(async ({sql,root,refreshTasteCaches}) => {
  const {tmdbCastFeatures} = await import(root + 'providers/tmdb/taste-credits.ts');
  const {tastePage,findTaste} = await import(root + 'social/taste-said.server.ts');
  const {targets, viewer, indices, id} = fixtures('timing');
  const account = viewer(indices[0]);
  const owner = account.id(true);
  let people = 0;
  let index = 0;
  const returning = new Set<string>();
  let oneTime = 0;
  function memory() {
    Bun.gc(true);
    return {heapBytes:heapStats().heapSize, rssBytes:process.memoryUsage.rss(), peakKiB:process.resourceUsage().maxRSS};
  }
  function story(t:Title) {
    const n = index++;
    // Ten recurring people, including one late credit. Everyone else is
    // unique to the title. A show has 40 episodes and a mix of role sizes.
    const cast = Array.from({length:120}, (_,order) => {
      const id = order < 9 || order === 119 ? 100 + order * 30 + n % 30 : 10000 + n * 120 + order;
      return {id, name: 'Player ' + id, order, total_episode_count: Math.max(1,40-order)};
    });
    const data = catalogue(t);
    const stored = tmdbCastFeatures(cast, t.medium, 40);
    people += stored.length;
    for (const {id} of stored) {
      if (Number(id.slice(5)) < 10000) returning.add(id);
      else oneTime++;
    }
    return {...data, features:{...data.features, cast:stored}};
  }
  const titles = [...targets, ...account.ratings.map(r => r.t)].filter(t => t.medium !== 'book');
  for (let start=0; start<titles.length; start+=200) {
    const batch = JSON.stringify(titles.slice(start,start+200).map(story));
    await sql`with items as materialized (
      select * from jsonb_to_recordset(${batch}::text::jsonb)
      d(id uuid, kind text, title text, genres text[], features jsonb, facts jsonb)
    ), movies as (
      insert into media(id,kind,title,genres,poster_path,release_date)
        select id,kind,title,genres,'/example',date '2020-05-01' from items returning id
    ), snapshots as (
      insert into metadata_snapshots(media_id,provider,raw)
        select id,'tmdb',jsonb_build_object('facts',facts) from items join movies using(id)
    ) insert into work_features(work_id,provider,features)
      select id,'tmdb',features from items join movies using(id)`;
  }
  await sql`insert into users(id,username) values (${owner},'Ensemble')`;
  const ratings = account.ratings.map(({t,stars}) => ({id:t.id,stars}));
  await sql`insert into ratings(user_id,media_id,value)
    select ${owner},id,stars from jsonb_to_recordset(${JSON.stringify(ratings)}::text::jsonb) t(id uuid,stars real)
    join media using (id)`;
  const instance = id('ensemble-provider');
  await sql`insert into provider_instances(id,provider,name,base_url)
    values(${instance},'tmdb','Ensemble recommendations','https://fictional.invalid')`;
  await sql`insert into recommendation_sets(instance_id,key,seed_id,items)
    select ${instance},id::text,id,${sql.array(targets.map(t => t.id),'UUID')}::uuid[]
    from ratings r join media m on m.id=r.media_id where user_id=${owner} and value>=4 limit 1`;
  await sql`analyze`;
  const before = memory();
  const start = performance.now();
  const refreshed = await refreshTasteCaches();
  const ms = Math.round(performance.now()-start);
  const after = memory();
  if (refreshed.refreshed !== 1) throw Error('Expected one refresh');
  const [stats] = await sql`select count(*)::int as stored, count(score)::int as scored,
    (select sum(pg_column_size(model)+pg_column_size(evidence))::int from user_taste_match_models) as bytes
    from user_taste_scores`;
  if (stats.scored < 10000) throw Error('Too few targets ' + JSON.stringify(stats));
  const [counts] = await sql`select
    sum(jsonb_array_length(model->'affinities'))::int as all_fold_traits,
    sum(jsonb_array_length(model->'affinities')) filter(where fold=-1)::int as traits,
    sum(jsonb_array_length(jsonb_path_query_array(model,'$.affinities[*] ? (@.dimension == "cast")')))
      filter(where fold=-1)::int as cast_traits,
    sum(octet_length(model::text)+octet_length(evidence::text))::int as json_bytes
    from user_taste_match_models where user_id=${owner}`;
  // Isolate the heap occupied by one reader's decoded model and evidence
  // from the catalogue index, fixtures, allocator slack and the DB client.
  const [payload] = await sql`select jsonb_agg(jsonb_build_object('model',model,'evidence',evidence))::text as data
    from user_taste_match_models where user_id=${owner}`;
  const empty = memory().heapBytes;
  const decoded = JSON.parse(payload.data);
  const decodedBytes = memory().heapBytes - empty;
  if (!decoded.length || !counts.traits || decodedBytes<=0) throw Error('Missing viewer model');
  const peak = after.peakKiB;
  const page = performance.now();
  await tastePage(owner);
  const search = performance.now();
  const found = await findTaste(owner,'Player 3670');
  const warm = performance.now();
  const again = await findTaste(owner,'Player 3670');
  if (again[0]?.trait !== 'person:3670' && found.length) throw Error('Lost the exact actor');
  console.log(JSON.stringify({titles:titles.length, credits:people, identities:returning.size+oneTime,
    before, after, decodedBytes, ...counts, ...stats, ms, refreshMaxRSS:peak,
    pageMs:Math.round(search-page), searchMs:Math.round(warm-search), repeatMs:Math.round(performance.now()-warm), found:found.length,
    maxRSS:process.resourceUsage().maxRSS}));
});
