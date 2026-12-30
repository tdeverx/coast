// Additional paired experiment. Uses the generators as published. Neither a
// target nor any rating for it supplies an answer or an observation.
import {catalogue,fixtures,screens,type Title} from '../2026-12-30-taste-viewers/fixtures';
import {withCatalogue} from './scratch';

const set = Bun.argv[2];
if (!set) throw Error('Pass a seed for the independent viewers');
const {targets,viewer} = fixtures(set);
const screen = targets.filter(t => t.medium !== 'book');
// Use only the metadata of a separate, unselected sample of 264 histories.
// The five/ten-rating viewer supplies their own opinions for this pool.
const pool = viewer(20).ratings.map(row => row.t);
const families = new Set(screen.map(t => t.family));
if (pool.some(t => families.has(t.family))) throw Error('Answer title in evaluation pool');
function counts(opinions: {stars:number; score:number|null; medium:string}[]) {
  // Compare within each viewer, feedback arm and medium. A missing score
  // ties at neutral for ranking, and is counted separately from a dismissal.
  const likes = opinions.filter(t => t.stars >= 4);
  let pairs = 0, wins = 0;
  for (const a of opinions) for (const b of opinions) {
    if (a.stars <= b.stars || a.medium !== b.medium) continue;
    pairs++;
    wins += (Math.sign((a.score ?? 50)-(b.score ?? 50))+1)/2;
  }
  return {liked:likes.length, low:likes.filter(t => t.score !== null && t.score < 50).length,
    missing:likes.filter(t => t.score === null).length, five:likes.filter(t => t.stars === 5).length,
    five80:likes.filter(t => t.stars === 5 && (t.score ?? 0) >= 80).length,
    weak80:opinions.filter(t => t.stars <= 3 && (t.score ?? 0) >= 80).length, wins, pairs};
}

await withCatalogue(async ({sql,root,refreshTasteCaches}) => {
  const {selectedItemMatches} = await import(root+'social/taste-personal-match.server.ts');
  async function insert(titles:Title[]) {
    const data = JSON.stringify(titles.map(catalogue));
    await sql`with entries as materialized (
      select * from jsonb_to_recordset(${data}::text::jsonb)
        r(id uuid,kind text,title text,genres text[],year int,features jsonb,facts jsonb)
    ), titles as (
      insert into media(id,kind,title,genres,release_date,poster_path)
        select id,kind,title,genres,make_date(year,1,1),'/fixture.png' from entries returning id
    ), facts as (
      insert into metadata_snapshots(media_id,provider,raw)
        select id,'tmdb',jsonb_build_object('facts',facts) from entries join titles using(id)
    ) insert into work_features(work_id,provider,features)
      select id,'tmdb',features from entries join titles using(id)`;
  }
  await insert([...screen,...pool]);
  const results = [];
  for (let i=0;i<8;i++) {
    const v = viewer(i);
    await insert([...v.ratings.map(r => r.t),...v.refusals]);
    const extra = screens.flatMap(m => pool.filter(t => t.medium === m).flatMap(t => {
      const {stars} = v.reveal(t);
      const how = stars === 5 ? 2 : stars >= 4 ? 1 : stars <= 1.5 ? -2 : stars <= 2.5 ? -1 : 0;
      return how ? [{id:t.id, how}] : [];
    }).slice(0,8));
    for (const feedback of [false,true]) {
      const user = v.id(feedback);
      await sql`insert into users(id,username) values(${user},${v.key+'-'+Number(feedback)})`;
      const train = JSON.stringify(v.ratings.map(({t,stars,again},day) => ({id:t.id,stars,plays:again?2:1,day})));
      await sql`insert into ratings(user_id,media_id,value,updated_at)
        select ${user},id,stars,timestamptz '2025-01-01'+day*interval '1 day'
        from jsonb_to_recordset(${train}::text::jsonb) r(id uuid,stars real,day int)`;
      await sql`insert into tracking_state(user_id,media_id,watched,play_count,updated_at)
        select ${user},id,true,plays,timestamptz '2025-01-01'+day*interval '1 day'
        from jsonb_to_recordset(${train}::text::jsonb) r(id uuid,plays int,day int)`;
      if (feedback) {
        await sql`insert into taste_statements(user_id,trait,name,how)
          select ${user},trait,name,how from jsonb_to_recordset(${JSON.stringify(v.statements)}::text::jsonb) t(trait text,name text,how smallint)`;
        await sql`insert into not_interested(user_id,work_id) select ${user},unnest(${sql.array(v.refusals.map(t=>t.id),'UUID')}::uuid[])`;
      }
      for (const arm of ['control','answered']) {
        if (arm === 'answered') {
          await sql`insert into title_taste(user_id,work_id,how)
            select ${user},id,how from jsonb_to_recordset(${JSON.stringify(extra)}::text::jsonb) t(id uuid,how smallint)`;
        }
        const result = await refreshTasteCaches();
        if (result.refreshed !== 1) throw Error('Expected one refreshed viewer '+JSON.stringify(result));
        const opinions = [];
        for (let start=0;start<screen.length;start+=72) {
          const batch = screen.slice(start,start+72);
          const scores = await selectedItemMatches(user,batch.map(t => t.id));
          for (const t of batch) {
            const card = scores.get(t.id);
            if (!card || card.pending || card.withheld) throw Error('Missing or seen target');
            opinions.push({medium:t.medium,stars:v.reveal(t).stars,score:card.score});
          }
        }
        results.push({set,viewer:v.key,feedback,arm,answers:arm === 'answered' ? extra.length : 0,
          positive:arm === 'answered' ? extra.filter(a => a.how>0).length : 0,...counts(opinions),
          observations:opinions.map(({score,stars,medium},j) => ({score,stars,medium,id:screen[j].id,family:screen[j].family}))});
      }
      await sql`delete from users where id=${user}`;
    }
    console.error(v.key);
  }
  console.log(JSON.stringify(results));
});
