import {test,expect} from 'bun:test';
import {sql} from 'drizzle-orm';
import {getDb,getSql} from '../src/lib/server/db';
import {sharedGameId} from '../src/lib/core/games/groups.server';
const run=process.env.COAST_DB_TEST==='1'?test:test.skip;
run('game regrouping blocks game mutations but leaves other media independent',async()=>{
 const db=getSql(),movie=crypto.randomUUID(),game=crypto.randomUUID();
 await db`insert into works(id,category,kind) values(${movie},'screen','movie'),(${game},'game','game')`;
 await db`insert into games(id,title) values(${game},'Lock fixture')`;
 let release!:()=>void,acquired!:()=>void;
 const hold=new Promise<void>(resolve=>release=resolve),ready=new Promise<void>(resolve=>acquired=resolve);
 const locking=db.begin(async tx=>{await tx`select pg_advisory_xact_lock(73001621)`;acquired();await hold;});
 try{
  await ready;
  const resolve=(id:string)=>getDb().transaction(async tx=>{await tx.execute(sql`set local statement_timeout='200ms'`);return sharedGameId(tx,id);});
  expect(await resolve(movie)).toBe(movie);
  await expect(resolve(game)).rejects.toMatchObject({cause:{errno:'57014'}});
 }finally{release();await locking;}
 expect(await getDb().transaction(tx=>sharedGameId(tx,game))).toBe(game);
});
