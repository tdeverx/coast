// Feed invented releases and dated watches to Coast's real backlog query.
// No connections, profile history or outcomes from an existing DB are read.
import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [panel, dest] = Bun.argv.slice(2);
assert(['smoke','development','validation'].includes(panel) && dest && process.env.TEST_DATABASE_URL);
const url = new URL(process.env.TEST_DATABASE_URL);
assert(['localhost','127.0.0.1','[::1]'].includes(url.hostname) && !(await Bun.file(dest).exists()));
const admin = new Bun.SQL(url.toString(), {max:1});
const db = 'coast_delays_' + crypto.randomUUID().replaceAll('-','');
const directory = await mkdtemp(join(tmpdir(),'coast-delays-'));
url.pathname = '/' + db;
process.env.DATABASE_URL = url.toString();
process.env.COAST_DATA_DIR = directory;
const {getSql, closeDb} = await import('../../../src/lib/server/db');
const {watchHabitsCtes} = await import('../../../src/lib/recommendations/watch-habits.server');

const smoke = panel === 'smoke';
const periods = smoke ? 6 : 80;
const count = smoke ? 2 : 24;
const hash = (key:string) => createHash('sha256').update('schedule/v1/'+panel+'/'+key).digest();
const unit = (key:string) => hash(key).readUInt32BE(0)/2**32;
const id = (key:string) => hash(key).toString('hex').slice(0,32)
  .replace(/^(.{8})(.{4})(.{4})(.{4})(.+)$/, '$1-$2-$3-$4-$5');
const series = Array.from({length:periods*14},(_,i)=>{
  const period = Math.floor(i/14);
  const kind = i%14;
  return {root:id('series/'+i), period, kind, episodes:Array.from({length:4},(_,j)=>id('episode/'+i+'/'+j))};
});
const schedule = series.flatMap(t=>t.episodes.map((episode,j)=>({
  root:t.root, item:episode, period:t.period, kind:t.kind, position:j+1,
  // Each block has two earlier weekly releases, then two eligible opportunities.
  // Four controls contain a hiatus, no local access, specials or an uncertain history.
  special:t.kind===12 && j>=2, missing:t.kind===10 && j>=2, delayed:t.kind===11 && j>=2
})));
type Forecast = {period:number; index:number; stars:number; returned:number; continued:number;
  started:number; earlier:number; flagged:boolean; scenario:string; behind:boolean};
function viewer(n:number) {
  const seed = 'viewer/'+n+'/';
  const random = (k:string) => unit(seed+k);
  const taste = (k:string) => 2*random(k)-1;
  const burden = .65 + .55*random('burden');
  const entries = new Map<string,Forecast>();
  const plays:string[] = [];
  for (const {root,period,kind,episodes} of series) {
    const at = String(period);
    const draw = (k:string) => random(at+'/'+kind+'/'+k);
    const noise = (k:string) => draw(k+'a')+draw(k+'b')+draw(k+'c')-1.5;
    const event = random('event/'+at);
    const scenario = event<.12?'gap':event<.36?'slow':event<.47?'weak-slate':'ordinary';
    const busy = scenario==='slow' ? burden+.9 : 0;
    const weak = scenario==='weak-slate' ? -.95 : 0;
    const genre = Math.floor(unit('genre/'+period+'/'+kind)*6);
    const fond = .65*taste('genre/'+genre)+noise('story')+weak;
    const current = fond + .95*noise('turn');
    // An earlier opinion is deliberately an imperfect proxy for the later one.
    const earlier = Math.round(Math.min(5,Math.max(.5,3.5+fond+noise('early')))*2)/2;
    const lag = .85*current+noise('late')-busy < -.68;
    const gap = scenario==='gap' && draw('blind')<.88;
    const behind = lag || gap;
    if (kind!==13) plays.push(episodes[0]);
    plays.push(episodes[1]);
    if (kind<10 && !behind) plays.push(episodes[2],episodes[3]);
    if (kind>=10) continue;
    const stars = Math.round(Math.min(5,Math.max(.5,3.45+current+noise('final')))*2)/2;
    // Outcomes observed later. Never send these to the backlog query.
    const continued = Number(current+noise('next')+.40-.12*busy>0);
    const returned = Number(.7*fond+.3*current+noise('return')>.65);
    const started = Number(.65*current+noise('start')+.25-.5*busy>0);
    entries.set(root,{period,index:kind,stars,continued,returned,started,earlier,behind,scenario,
      flagged:scenario==='gap' && random('report/'+period)<.75});
  }
  return {entries, plays};
}

let created=false;
try {
  await admin.unsafe('CREATE DATABASE '+db+" TEMPLATE template0 ENCODING 'UTF8'");
  created=true;
  const migration = Bun.spawn([process.execPath,'scripts/migrate.ts'], {env:process.env,stdout:'inherit',stderr:'inherit'});
  assert.equal(await migration.exited,0);
  const sql = getSql();
  await sql`create table invented as
    select *,date '2013-01-01'+period*35+7*(position-1) as day from
      jsonb_to_recordset(${JSON.stringify(schedule)}::text::jsonb)
      s(root uuid,item uuid,period int,kind int,position int,special boolean,missing boolean,delayed boolean)`;
  await sql`insert into media(id,kind,title) select distinct root,'show','Invented series' from invented`;
  await sql`insert into shows(media_id) select distinct root from invented`;
  await sql`insert into media(id,kind,title,release_date)
    select item,'episode','Invented episode',case when not missing then day end from invented`;
  await sql`insert into episodes(media_id,show_id,season_number,episode_number,is_special)
    select item,root,1,position,special from invented`;
  const results=[];
  for (let n=0;n<count;n++) {
    const {entries,plays} = viewer(n);
    const owner = id('owner/'+n);
    // Exactly one known watch per watched episode. No deduplication or provider sync is needed here.
    const rows = await sql<{root:string; behind:number|null}[]>`with
      screen_watches as materialized (
        select item as media_id,day::timestamptz+interval '1 hour' as first_watch,
          day::timestamptz+interval '1 hour' as last_watch,1 as known_plays
        from invented where item=any(${sql.array(plays,'UUID')}::uuid[])
      ), jellyfin_plays as (
        select item as media_id,timestamptz '2099-01-01' as available_since from invented where delayed
      ), ${watchHabitsCtes(sql,owner,'local-preferred',true)}
      eligible as (
        select o.root from opportunities o join invented i on i.item=o.media_id and i.root=o.root
        where o.opportunity is not null and o.opportunity<=date '2013-01-01'+i.period*35+22
        group by o.root having count(distinct o.media_id) filter(where i.position<=2 and o.first_watch is not null)=2
          and count(distinct o.media_id) filter(where i.position>2)=2
      )
      select root,behind from eligible left join watch_backlogs using(root) order by root`;
    assert.equal(rows.length,entries.size);
    const windows = new Map<number,Forecast[]>();
    for (const {root,behind} of rows) {
      const example=entries.get(root)!;
      assert(example);
      assert.equal(behind,example.behind ? .5 : null);
      if (!windows.has(example.period)) windows.set(example.period,[]);
      windows.get(example.period)!.push({...example,behind:behind!==null});
    }
    for (const group of windows.values()) {
      assert.equal(group.length,10);
      const total=group.filter(r=>r.behind).length;
      for (const row of group) {
        results.push({...row,viewer:n,peers:group.length-1,late:total-Number(row.behind)});
      }
    }
  }
  await writeFile(dest,JSON.stringify({panel,results}),{flag:'wx',mode:0o600});
  console.log(panel,results.length,'dated observations checked');
} finally {
  await closeDb();
  if(created)await admin.unsafe('DROP DATABASE '+db+' WITH (FORCE)');
  await admin.close();
  await rm(directory,{recursive:true,force:true});
}
