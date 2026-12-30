// Run the same harness from each Coast checkout. Never use an application DB.
import {mkdtemp, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {catalogue,fixtures,genres,screens,type Title} from './fixtures';

const [set,out] = Bun.argv.slice(2);
if (!['development','validation','timing','smoke'].includes(set) || !out || !process.env.TEST_DATABASE_URL)
  throw Error('Pass a panel, a new output file and a disposable local TEST_DATABASE_URL.');
const url=new URL(process.env.TEST_DATABASE_URL);
if(!['localhost','127.0.0.1','[::1]'].includes(url.hostname))throw Error('Local databases only');
if(await Bun.file(out).exists())throw Error('Use a new output file.');
const admin=new Bun.SQL(url.toString(),{max:1});
const temp=await mkdtemp(join(tmpdir(),'coast-viewers-'));
const name='coast_panel_'+crypto.randomUUID().replaceAll('-','');
url.pathname='/'+name;
process.env.DATABASE_URL=url.toString();
process.env.COAST_DATA_DIR=temp;
const root=process.cwd()+'/src/lib/';
const {getSql,closeDb}=await import(root+'server/db/index.ts');
const {refreshTasteCaches}=await import(root+'social/taste-cache.server.ts');
const {selectedItemMatches}=await import(root+'social/taste-personal-match.server.ts');
const {recommendationRows}=await import(root+'recommendations/query.server.ts');
const {targets,viewer,indices,id}=fixtures(set);
const service=id('local-fixture-provider');
const timing=set==='timing';
const byId=new Map(targets.map((t,i)=>[t.id,i]));
let created=false;
try {
  await admin.unsafe('CREATE DATABASE '+name+" TEMPLATE template0 ENCODING 'UTF8'");
  created=true;
  const migration=Bun.spawn([process.execPath,'scripts/migrate.ts'],{env:process.env,stdout:'inherit',stderr:'inherit'});
  if(await migration.exited)throw Error('Migration failed');
  const sql=getSql();
  await sql`insert into system_settings(key,value) values('coast','{"experimentalBooks":true}'::jsonb)
    on conflict(key) do update set value=system_settings.value || excluded.value`;
  await sql`insert into provider_instances(id,provider,name,base_url)
    values(${service},'tmdb','Generated suggestions','https://fictional.invalid')`;
  async function insert(titles:Title[]) {
    for(let start=0;start<titles.length;start+=500){
      const batch=titles.slice(start,start+500);
      const rows=JSON.stringify(batch.map(catalogue));
      await sql`insert into media(id,kind,title,genres,release_date,poster_path)
        select id,kind,title,genres,make_date(year,1,1),'/fixture.png'
        from jsonb_to_recordset(${rows}::text::jsonb) r(id uuid,kind text,title text,genres text[],year int)
        where kind in ('movie','show')`;
      if(batch.some(t=>t.medium==='book')){
        await sql`insert into works(id,category,kind) select id,'book','book'
          from jsonb_to_recordset(${rows}::text::jsonb) r(id uuid,kind text) where kind='book'`;
        await sql`insert into reading_works(id,provider,external_id,kind,title,source_url,authors,subjects,release_date,cover_url)
          select id,'openlibrary','OL'||n||'W','book',title,'https://fictional.invalid/'||n,array[writer],genres,make_date(year,1,1),'https://fictional.invalid/cover'
          from (select *,row_number() over(order by id) as n from jsonb_to_recordset(${rows}::text::jsonb)
            r(id uuid,kind text,title text,writer text,genres text[],year int) where kind='book') books`;
      }
      await sql`insert into work_features(work_id,provider,features)
        select id,'tmdb',features from jsonb_to_recordset(${rows}::text::jsonb) r(id uuid,kind text,features jsonb) where kind<>'book'`;
      await sql`insert into metadata_snapshots(media_id,provider,raw)
        select id,'tmdb',jsonb_build_object('facts',facts) from jsonb_to_recordset(${rows}::text::jsonb)
        r(id uuid,kind text,facts jsonb) where kind<>'book'`;
    }
  }
  await insert(targets);
  const runs=[];
  for(const index of set==='smoke'?[0,16,20]:indices){
    const v=viewer(index);
    const works=v.ratings.map(r=>r.t);
    await insert(works);
    for(const {t,items} of v.seeds)await sql`insert into recommendation_sets(instance_id,key,seed_id,items)
      values(${service},${t.id},${t.id},${sql.array(items,'UUID')}::uuid[])`;
    const arms=[];
    for(const feedback of timing?[true]:[false,true]){
      const user=v.id(feedback);
      await sql`insert into users(id,username) values(${user},${v.key+'-'+Number(feedback)})`;
      const train=JSON.stringify(v.ratings.map(({t,stars,again},i)=>({id:t.id,stars,plays:again?2:1,day:i})));
      await sql`insert into ratings(user_id,media_id,value,updated_at)
        select ${user},id,stars,timestamptz '2025-01-01'+day*interval '1 day'
        from jsonb_to_recordset(${train}::text::jsonb) r(id uuid,stars real,day int)`;
      await sql`insert into tracking_state(user_id,media_id,watched,play_count,updated_at)
        select ${user},id,true,plays,timestamptz '2025-01-01'+day*interval '1 day'
        from jsonb_to_recordset(${train}::text::jsonb) r(id uuid,plays int,day int)`;
      if(feedback){
        await insert(v.refusals);
        await sql`insert into taste_statements(user_id,trait,name,how)
          select ${user},trait,name,how from jsonb_to_recordset(${JSON.stringify(v.statements)}::text::jsonb) t(trait text,name text,how smallint)`;
        await sql`insert into not_interested(user_id,work_id) select ${user},unnest(${sql.array(v.refusals.map(t=>t.id),'UUID')}::uuid[])`;
      }
      if(timing)await sql`analyze`;
      const start=performance.now();
      const result=await refreshTasteCaches();
      const ms=Math.round(performance.now()-start);
      if(result.refreshed!==1)throw Error('Expected one publication '+JSON.stringify(result));
      const stored=await sql`select work_id,score,confidence from user_taste_scores where user_id=${user}`;
      const warm=new Map(stored.map(r=>[r.work_id,r]));
      if(timing){
        arms.push({ms,stored:stored.length,eligible:targets.length,measured:targets.filter(t=>warm.has(t.id)).length});
        break;
      }
      const rows=[];
      for(const m of [...screens,'book'] as const){
        const seed=v.seeds.find(s=>s.t.medium===m);
        const queries=[['feed','recommendations','']];
        if(seed)queries.push(['genre','row','&genre='+encodeURIComponent(genres[seed.t.genres[0]])],['related','row','&work='+seed.t.id]);
        for(const [kind,feature,query] of queries){
          const params='?category='+(m==='book'?'reading':'screen')+'&kind='+m+'&seed=viewers'+query;
          const answer=await recommendationRows(user,feature,new URL('http://fixture.invalid/'+params));
          const top=answer.items.slice(0,20).map(item=>byId.get(item.id)??-1);
          if(top.includes(-1))throw Error('Unexpected training or refused title in a recommendation');
          if(new Set(top).size!==top.length)throw Error('Repeated title');
          rows.push({medium:m,kind,total:answer.total,top});
        }
      }
      const predictions=[];
      for(let j=0;j<targets.length;j+=72){
        const batch=targets.slice(j,j+72);
        const cards=await selectedItemMatches(user,batch.map(t=>t.id));
        for(const t of batch){
          const card=cards.get(t.id),cache=warm.get(t.id);
          if(!card||card.pending||card.withheld)throw Error('Target or family reached the fit');
          predictions.push({card:card.score,row:cache?.score??null,warm:!!cache,confidence:cache?.confidence??0});
        }
      }
      arms.push({feedback,ms,predictions,rows});
      await sql`delete from users where id=${user}`;
    }
    runs.push({viewer:v.key,group:v.group,ratings:v.ratings.length,high:v.ratings.filter(r=>r.stars>=4).length,
      outcomes:timing?[]:targets.map(v.reveal),arms});
    console.log(v.key,arms.map(a=>a.ms).join('/'),'ms');
    if(!timing){
      await sql`delete from recommendation_sets where instance_id=${service}`;
      await sql`delete from works where id=any(${sql.array([...works,...v.refusals].map(t=>t.id),'UUID')}::uuid[])`;
    }
  }
  const catalogueKeys=targets.map(({id,medium,family,genres:labels})=>({id,medium,family,genres:labels.map(g=>genres[g])}));
  await writeFile(out,JSON.stringify({set,targets:timing?[]:catalogueKeys,runs}),{flag:'wx',mode:0o600});
} finally {
  await closeDb();
  if(created)await admin.unsafe('DROP DATABASE '+name+' WITH (FORCE)');
  await admin.close();
  await rm(temp,{recursive:true,force:true});
}
