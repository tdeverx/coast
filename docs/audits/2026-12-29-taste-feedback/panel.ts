// Run from a Coast checkout. Only the local disposable test account creates databases.
import { createHash } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const root = process.cwd();
const { getSql, closeDb } = await import(root + '/src/lib/server/db/index.ts');
const { selectedItemMatches } = await import(root + '/src/lib/social/taste-personal-match.server.ts');
const { refreshTasteCaches } = await import(root + '/src/lib/social/taste-cache.server.ts');
const { personTaste, workTraits } = await import(root + '/src/lib/social/taste-said.server.ts');
const { captureTaste, workFold } = await import(root + '/scripts/taste-replay.ts');
const [out] = Bun.argv.slice(2);
if (!out || !process.env.TEST_DATABASE_URL) throw Error('Pass an output prefix and a local TEST_DATABASE_URL.');
const url = new URL(process.env.TEST_DATABASE_URL);
if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) throw Error('Local test databases only');
const hash = (key: string) => createHash('sha256').update('synthetic-coast-v1/' + key).digest();
const fraction = (key: string) => hash(key).readUInt32BE() / 2 ** 32;
const pick = (key: string, n: number) => Math.floor(fraction(key) * n);
function uuid(key: string) {
  const h = hash(key).toString('hex');
  return [h.slice(0,8), h.slice(8,12), '4'+h.slice(13,16), 'a'+h.slice(17,20), h.slice(20,32)].join('-');
}
const genres = ['Drama','Action','Comedy','Fantasy','Horror','Crime','History','Adventure'];
const tags = ['Space','Ghosts','Anime','Heists','Nature','Cooking','Revenge','Musicals','Sports','Dragons','Gore','Survival'];
const media = ['movie','show'] as const;
const viewers = [0,1,2,3];
const titles = media.flatMap(medium => Array.from({ length: 320 }, (_, i) => {
  const key = medium+'-'+i;
  const group = medium+'-'+(i<96 ? i-i%2 : i);
  const genre = pick(group+'/genre',genres.length);
  const tag = pick(key+'/tag',tags.length);
  const studio = pick(group+'/studio',16);
  const style = pick(key+'/style',9);
  const creator = pick(group+'/creator',32);
  return { id: uuid(key), key, medium, genre, tag, studio, style, creator,
    family: uuid(group), fold: workFold(uuid(group)), rated: i<192, i };
}));
type Title = typeof titles[number];
// The same tastes produce each viewer's statements, decisions and ratings. The
// training inputs never depend on the held-out ratings or their residuals.
const byGenre = [1.1,.7,.25,0,-.25,-.5,-.9,-1.45];
const byTag = [1,.75,.5,.4,.25,.1,0,-.1,-.25,-.55,-.85,-1.2];
function preference(v: number, t: Title) {
  const g = byGenre[(t.genre+2*v)%genres.length];
  const tag = byTag[(t.tag+3*v)%tags.length];
  const maker = fraction(v+'/studio/'+t.studio) - .5;
  const person = fraction(v+'/'+t.medium+'/creator/'+t.creator) - .5;
  const style = fraction(v+'/'+t.medium+'/style/'+t.style) - .5;
  return g + tag + maker + person + style;
}
function opinion(v: number, t: Title) {
  const noise = fraction(v+'/noise/'+t.key)+fraction(v+'/more/'+t.key)-1;
  return Math.min(5, Math.max(.5, Math.round(2*(3.55+preference(v,t)+1.5*noise))/2));
}
function answers(v: number) {
  const genre = (n: number) => 'genre:'+genres[(n+8-2*v)%8].toLowerCase();
  const tag = (n: number) => 'tag:'+tags[(n+12-3*v)%12].toLowerCase();
  return [[genre(0),2],[genre(6),-1],[tag(1),1],[tag(11),-2]].map(([trait,how])=>({trait,how}));
}
const admin = new Bun.SQL(url.toString(), {max:1});
const name = 'coast_taste_test_'+crypto.randomUUID().replaceAll('-','');
const dir = await mkdtemp(join(tmpdir(),'coast-taste-test-'));
let created = false;
const save = (suffix: string, value: unknown) => writeFile(out+suffix, JSON.stringify(value), {flag:'wx', mode:0o600});
try {
  await admin.unsafe('CREATE DATABASE '+name+" TEMPLATE template0 ENCODING 'UTF8'");
  created = true;
  url.pathname='/'+name;
  process.env.DATABASE_URL=url.toString();
  process.env.COAST_DATA_DIR=dir;
  const migration = Bun.spawn([process.execPath,'scripts/migrate.ts'], {env:process.env, stdout:'inherit', stderr:'inherit'});
  if (await migration.exited) throw Error('Could not migrate test database');
  const sql = getSql();
  const catalogue = titles.map(t=>({id:t.id, kind:t.medium, title:t.key, genre:genres[t.genre],
    features:{tags:[{id:'fixture:'+t.tag,name:tags[t.tag]}],
      ...(t.i<96?{franchises:[{id:t.family,name:'Series '+t.family}]}:{})},
    facts:{studios:[{id:String(t.studio+1),name:'Maker '+t.studio}],
      credits:[{id:String(t.creator+1),name:'Artist '+t.creator,role:t.medium==='movie'?'Director':'Creator'}]}}));
  await sql`insert into media(id,kind,title,genres,release_date,poster_path) select id,kind,title,array[genre],'2015-01-01','/fixture.png'
    from jsonb_to_recordset(${JSON.stringify(catalogue)}::text::jsonb) r(id uuid,kind text,title text,genre text)`;
  await sql`insert into work_features(work_id,provider,features) select id,'tmdb',features
    from jsonb_to_recordset(${JSON.stringify(catalogue)}::text::jsonb) r(id uuid,features jsonb)`;
  await sql`insert into metadata_snapshots(media_id,provider,raw) select id,'tmdb',jsonb_build_object('facts',facts)
    from jsonb_to_recordset(${JSON.stringify(catalogue)}::text::jsonb) r(id uuid,facts jsonb)`;
  async function insert(v:number, fold:number, feedback:boolean) {
    const username = 'replay-'+v+'-'+(fold+1)+'-'+Number(feedback);
    const id = uuid(username);
    await sql`insert into users(id,username) values(${id},${username})`;
    const train = titles.filter(t=>t.rated && t.fold!==fold).map(t=>({id:t.id, stars:opinion(v,t), day:Math.floor(t.i/24)}));
    await sql`insert into ratings(user_id,media_id,value,updated_at)
      select ${id},id,stars,timestamptz '2025-01-01'+day*interval '1 day' from jsonb_to_recordset(${JSON.stringify(train)}::text::jsonb) r(id uuid,stars real,day int)`;
    await sql`insert into tracking_state(user_id,media_id,watched,play_count,updated_at)
      select ${id},id,true,1,timestamptz '2025-01-01'+day*interval '1 day' from jsonb_to_recordset(${JSON.stringify(train)}::text::jsonb) r(id uuid,day int)`;
    if (feedback) {
      await sql`insert into taste_statements(user_id,trait,name,how) select ${id},trait,split_part(trait,':',2),how
        from jsonb_to_recordset(${JSON.stringify(answers(v))}::text::jsonb) r(trait text,how smallint)`;
      const hidden = titles.filter(t=>!t.rated && preference(v,t)+fraction('skip/'+v+'/'+t.key)-.5 < -1);
      await sql`insert into not_interested(user_id,work_id) select ${id},unnest(${sql.array(hidden.map(t=>t.id),'UUID')}::uuid[])`;
    }
    return {id,username};
  }
  const control = await insert(0,-1,false);
  const capture = [];
  for (const medium of media) capture.push({...await captureTaste(control.username,medium),asOf:Date.UTC(2026,0,1)});
  await save('-capture.json',capture);
  await save('-dates.json',titles.filter(t=>t.rated).map(t=>({id:t.id,medium:t.medium,stars:opinion(0,t),
    at:new Date(Date.UTC(2025,0,1+Math.floor(t.i/24))).toISOString()})));
  await sql`delete from users where id=${control.id}`;
  const runs = media.map(medium=>({medium,split:'franchise',budget:'all',targets:[] as unknown[]}));
  for (const v of viewers) {
    for (let fold=0;fold<5;fold++) {
      const held = titles.filter(t=>t.rated && t.fold===fold);
      const cohort = [];
      for (const feedback of [false,true]) cohort.push(await insert(v,fold,feedback));
      const result = await refreshTasteCaches();
      if (result.refreshed!==2) throw Error(JSON.stringify(result));
      const rows = new Map(held.map(t=>[t.id, {id:v+'/'+t.id,stars:opinion(v,t),group:v+'/'+fold,cluster:v+'/'+t.family,
        genres:[genres[t.genre]],scores:{} as Record<string,number|null>}]));
      for (const [arm,{id}] of cohort.entries()) {
        const stored = new Map((await sql`select work_id,score from user_taste_scores where user_id=${id}`).map(r=>[r.work_id,r.score]));
        const {taste} = await personTaste(id);
        const traits = await workTraits(held.map(t=>t.id));
        const suffix = arm?'Feedback':'';
        for (let start=0;start<held.length;start+=72) {
          const batch = held.slice(start,start+72);
          const matches = await selectedItemMatches(id,batch.map(t=>t.id));
          for (const t of batch) {
            const match = matches.get(t.id);
            if (!match || match.pending || match.withheld) throw Error('Missing independent match');
            const s = rows.get(t.id)!.scores;
            const base = stored.get(t.id) ?? null;
            s['row'+suffix] = base;
            s['card'+suffix] = match.score;
            // Historical row statements were applied after reading the stored score.
            if (arm) s.overlay = taste.matchOf({id:t.id,traits:traits.get(t.id)??[]},base).score;
          }
        }
      }
      for (const t of held) runs.find(r=>r.medium===t.medium)!.targets.push(rows.get(t.id));
      await sql`delete from users where id=any(${sql.array(cohort.map(c=>c.id),'UUID')}::uuid[])`;
      console.log('Finished',v,fold,held.length);
    }
  }
  await save('-scores.json',{runs});
} finally {
  await closeDb();
  if (created) await admin.unsafe('DROP DATABASE '+name+' WITH (FORCE)');
  await admin.close();
  await rm(dir,{recursive:true,force:true});
}
