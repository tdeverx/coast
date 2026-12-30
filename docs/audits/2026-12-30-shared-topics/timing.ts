// Run this script by absolute path from either checkout. Local throwaway DB only.
// The first two rows that feed the top of a page are loaded together, as in Coast.
import {withCatalogue} from '../2026-12-30-taste-people/scratch';

await withCatalogue(async ({sql, root}) => {
  const {genericRecommendationRows} = await import(root + 'recommendations/generic.server.ts');
  const {recommendationRows} = await import(root + 'recommendations/query.server.ts');
  const {shelfTitles} = await import(root + 'server/queries/screen-pages.server.ts');
  const {answer, plain} = await import(root + '../next/library/sentence.ts');
  const [{id}] = await sql`insert into users(username) values ('Example') returning id`;
  await sql`with sample as materialized (
    select ('00000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid as id,n,case when n<10000 then 'movie' else 'show' end as kind,
      case when n>=10000 and n%10 in (1,2) then 'Sci-Fi & Fantasy'
        when n%10=0 then 'Science Fiction' when n%10=1 then 'Sci-Fi'
        when n%10=2 then 'scifi' when n%10=3 then 'Dark comedy'
        when n%10 in (4,5) then 'Comedy' else 'Crime' end as genre,
      (array['space travel','dragon','time travel','unmapped'])[n/10%4+1] as tag
      from generate_series(0,11999) n
  ), titles as (
    insert into media(id,kind,title,genres,runtime_minutes,release_date,poster_path)
      select id,kind,'Example '||n,array[genre,'Drama'],100,date '2024-03-01','/sample' from sample
      returning id
  ), snapshots as (
    insert into metadata_snapshots(media_id,provider,raw)
      select id,'tmdb',jsonb_build_object('facts',jsonb_build_object('keywords',
        jsonb_build_array(jsonb_build_object('name',tag)))) from titles join sample using(id)
  ) insert into work_features(work_id,provider,features)
    select id,'tmdb',jsonb_build_object('tags',jsonb_build_array(jsonb_build_object('name',tag)))
    from titles join sample using(id)`;
  await sql`insert into ratings(user_id,media_id,value) values (${id},'00000000-0000-4000-8000-000000000000'::uuid,5)`;
  await sql`with instance as (
 insert into provider_instances(provider,name,base_url) values('jellyfin','Sample library','http://sample.invalid') returning id
), link as (
 insert into provider_connections(user_id,instance_id,status) select u.id,instance.id,'connected' from users u cross join instance returning id,user_id
), items as (
 insert into provider_items(instance_id,external_id,media_id,kind) select instance.id,m.id::text,m.id,m.kind from media m cross join instance returning id,media_id
) insert into availability(user_id,connection_id,media_id,provider_item_id,state)
 select link.user_id,link.id,items.media_id,items.id,'available' from items cross join link`;
  await sql`analyze`;

  const report: object[] = [];
  const ms = (time:number) => +time.toFixed(3);
  async function timed(name:string, run:() => number | Promise<number>, repeats=25) {
    const samples:number[] = [];
    let found = -1;
    for (let i=0; i<repeats+3; i++) {
      const start = performance.now();
      const count = await run();
      samples.push(ms(performance.now()-start));
      if (count<=0 || (i && count!==found)) throw Error(name+' changed or empty ('+count+')');
      found = count;
    }
    const order = samples.slice(3).sort((a,b) => a-b);
    const percentile = (n:number) => order[Math.ceil(n*repeats)-1];
    report.push({name,found,first:samples[0],median:percentile(.5),p95:percentile(.95),samples});
  }
  for (const [label, rows] of [['generic',genericRecommendationRows],['personal',recommendationRows]] as const) {
    for (const genre of ['Science Fiction','Drama']) {
      await timed(label+' '+genre,async () => {
        const pages = await Promise.all(['movie','show'].map(kind => {
          const url = new URL('https://sample.invalid/?category=screen&available=true&reason=liked&page=1&seed=fixed');
          url.searchParams.set('kind',kind);
          url.searchParams.set('genre',genre);
          return rows(id,'row',url);
        }));
        if (pages.some(({items}) => !items.length)) throw Error('No cards');
        return pages[0].total + pages[1].total;
      });
    }
  }
  let shelf;
  await timed('shelf',async () => {
    shelf = await shelfTitles(id,'movie');
    return shelf.titles.length;
  });
  if (shelf.titles.length!==10000) throw Error('Missing movies');
  for (const genre of ['Science Fiction','Drama']) {
    const name = shelf.genres.find((g:string) => g.toLowerCase()===genre.toLowerCase());
    if (!name) throw Error('No filter');
    await timed('filter '+genre,() => answer(shelf.titles,shelf,{...plain,genre:name},'movie').length,101);
  }
  console.log(JSON.stringify(report));
});
