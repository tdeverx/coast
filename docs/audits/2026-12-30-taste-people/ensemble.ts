// Separate synthetic load test. Run from either checkout, without editing
// the frozen viewer harness. Requires a local disposable PostgreSQL instance.
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {catalogue, fixtures, type Title} from '../2026-12-30-taste-viewers/fixtures';

const url = new URL(process.env.TEST_DATABASE_URL!);
if (!['localhost', '127.0.0.1','[::1]'].includes(url.hostname)) throw Error('Local test database required');
const admin = new Bun.SQL(url.toString(),{max:1});
const temp = await mkdtemp(join(tmpdir(), 'coast-ensemble-'));
const name = 'coast_ensemble_' + crypto.randomUUID().replaceAll('-', '');
url.pathname = '/' + name;
process.env.DATABASE_URL = url.toString();
process.env.COAST_DATA_DIR = temp;
const root = process.cwd() + '/src/lib/';
const {getSql, closeDb} = await import(root + 'server/db/index.ts');
const {refreshTasteCaches} = await import(root + 'social/taste-cache.server.ts');
const {tmdbCastFeatures} = await import(root + 'providers/tmdb/taste-credits.ts');
const {tastePage,findTaste} = await import(root + 'social/taste-said.server.ts');
const {targets, viewer, indices, id} = fixtures('timing');
const account = viewer(indices[0]);
const owner = account.id(true);
let created = false;
let people = 0;
let index = 0;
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
  return {...data, features:{...data.features, cast:stored}};
}
try {
  await admin.unsafe('CREATE DATABASE ' + name + " TEMPLATE template0 ENCODING 'UTF8'");
  created = true;
  const migration = Bun.spawn([process.execPath,'scripts/migrate.ts'],{env:process.env,stdout:'ignore',stderr:'inherit'});
  if (await migration.exited) throw Error('Migration failed');
  const sql = getSql();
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
  const start = performance.now();
  const refreshed = await refreshTasteCaches();
  const ms = Math.round(performance.now()-start);
  if (refreshed.refreshed !== 1) throw Error('Expected one refresh');
  const [stats] = await sql`select count(*)::int as stored, count(score)::int as scored,
    (select sum(pg_column_size(model)+pg_column_size(evidence))::int from user_taste_match_models) as bytes
    from user_taste_scores`;
  if (stats.scored < 10000) throw Error('Too few targets ' + JSON.stringify(stats));
  const peak = process.resourceUsage().maxRSS;
  const page = performance.now();
  await tastePage(owner);
  const search = performance.now();
  const found = await findTaste(owner,'Player 3670');
  const warm = performance.now();
  const again = await findTaste(owner,'Player 3670');
  if (again[0]?.trait !== 'person:3670' && found.length) throw Error('Lost the exact actor');
  console.log(JSON.stringify({titles:titles.length, credits:people, ...stats, ms, refreshMaxRSS:peak,
    pageMs:Math.round(search-page), searchMs:Math.round(warm-search), repeatMs:Math.round(performance.now()-warm), found:found.length,
    maxRSS:process.resourceUsage().maxRSS}));
} finally {
  await closeDb();
  if (created) await admin.unsafe('DROP DATABASE ' + name + ' WITH (FORCE)');
  await admin.close();
  await rm(temp,{recursive:true,force:true});
}
