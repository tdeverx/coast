import { afterAll, expect, test } from 'bun:test';
import { sql } from 'drizzle-orm';
import { getDb, closeDb } from '../src/lib/server/db';
import { importIgdbMatches } from '../src/lib/core/games/igdb-batch.server';
import { mapIgdbGame } from '../src/lib/providers/igdb/adapter.server';
import { importCost } from './support/import-cost';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
afterAll(async () => { if (process.env.COAST_DB_TEST === '1') await closeDb(); });

run('IGDB matches use bounded writes, preserve exact aliases, and skip unchanged content', async () => {
  const games = Array.from({length:50}, (_,n) => mapIgdbGame({
    id:200+n, name:'Title '+n, external_games:[{uid:String(1000+n),url:'https://store.steampowered.com/app/'+(1000+n)+'/'}],
  }));
  const versions=async()=>Array.from(await getDb().execute<{id:string;row:string;features:string}>(sql`
    select g.id,g.xmin::text as row,f.xmin::text as features from games g
    join game_external_ids e on e.game_id=g.id and e.provider='steam'
    join work_features f on f.work_id=g.id and f.provider='igdb' order by e.external_id`));
  const first=await importCost('IGDB 50 matches',async()=>expect(await importIgdbMatches(games)).toBe(true));
  expect(first).toBeLessThan(12);
  const before=await versions();
  expect(before).toHaveLength(50);
  const second=await importCost('IGDB 50 unchanged',async()=>expect(await importIgdbMatches(games)).toBe(true));
  expect(second).toBeLessThan(12);
  expect(await versions()).toEqual(before);
  const conflict={...games[0],identities:games[1].identities};
  expect(await importIgdbMatches([conflict])).toBe(false);
  expect(await versions()).toEqual(before);
  games[0].title='Corrected title';
  expect(await importIgdbMatches(games)).toBe(true);
  const after=await versions();
  expect(after[0].id).toBe(before[0].id);
  expect(after[0].row).not.toBe(before[0].row);
  expect(after.slice(1)).toEqual(before.slice(1));
});

run('a shared embedded parent is inserted once, and a conflicting edge rolls back the page',async()=>{
  const parent={id:7001,name:'Shared parent'};
  const games=[7002,7003].map(id=>mapIgdbGame({id,name:'Version '+id,version_parent:parent}));
  expect(await importIgdbMatches(games)).toBe(true);
  const [count]=await getDb().execute<{edges:number;roots:number}>(sql`
    select count(*)::int edges,count(distinct parent_id)::int roots from game_variants where kind='edition'`);
  expect(count).toMatchObject({edges:2,roots:1});
  const bad=mapIgdbGame({id:7002,name:'Conflicting',version_parent:{id:7004,name:'Wrong parent'}});
  expect(await importIgdbMatches([bad])).toBe(false);
  expect(await getDb().execute(sql`select id from games where title in ('Wrong parent','Conflicting')`)).toHaveLength(0);
});
