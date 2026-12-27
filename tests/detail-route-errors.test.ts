import {expect,test} from 'bun:test';
import * as v from 'valibot';
import {error} from '@sveltejs/kit';
import {AppError} from '../src/lib/server/security/errors';
import {DomainError} from '../src/lib/core/errors';
import {openDetailLink} from '../src/lib/server/detail-links';
import {GET as person} from '../src/routes/(classic)/people/[id]/+server';
import {GET as group} from '../src/routes/(classic)/media/reading-collection/[id]/+server';
import {GET as book} from '../src/routes/(classic)/media/openlibrary/[externalId]/+server';
import {GET as comic} from '../src/routes/(classic)/media/comic-vine/[externalId]/+server';
import {GET as remoteGame} from '../src/routes/(classic)/games/igdb/[instance]/[id]/+server';
import {GET as musicSource} from '../src/routes/(classic)/music/[connection]/[id]/+server';
import {GET as history} from '../src/routes/(classic)/media/[id]/history/+server';

const id='00000000-0000-4000-8000-000000000001';
const origin='http://coast.invalid';
const event={params:{id},locals:{user:null},url:new URL(origin),depends(){}};

test('private detail bookmarks open the matching popup and preserve accepted query parameters',()=>{
 for (const [get,href] of [
  [person,'/people/1?section=all&page=2'],
  [group,`/media/reading-collection/${id}?section=issues&page=3`],
  [book,'/media/openlibrary/OL123W'],
  [comic,'/media/comic-vine/4000-123'],
  [remoteGame,`/games/igdb/${id}/123?section=insights`],
  [musicSource,`/music/${id}/${'1'.repeat(32)}?page=2`],
  [history,`/media/${id}/history`],
 ] as const) {
  expect(()=>get({url:new URL(href,origin)} as never)).toThrow(
    expect.objectContaining({status:303,location:`/for-you?detail=${encodeURIComponent(href)}`})
  );
 }
 expect(()=>openDetailLink(new URL('/people/unknown',origin))).toThrow(expect.objectContaining({status:400}));
});

for(const [path,loader,href] of [
 ['src/routes/(classic)/games/[id]/+page.server.ts','gameDetailData',`/games/${id}?section=activity`],
 ['src/routes/(classic)/music/work/[id]/+page.server.ts','musicDetailData',`/music/work/${id}?page=2`],
] as const){
 const source=new Bun.Transpiler({loader:'ts'}).transformSync(await Bun.file(path).text()).replace(/^import[^;]+;\n?/gm,'').replace('export const load','const load');
 function route(read:()=>unknown){
  return new Function('error','AppError','DomainError','v',loader,'openDetailLink',`${source}\nreturn load;`)(error,AppError,DomainError,v,read,openDetailLink);
 }
 test(`${href} keeps public details and forwards signed-in visits to the popup`,async()=>{
  const expected={item:{title:'Details'}},url=new URL(href,origin);
  expect(await route(async()=>expected)({...event,url})).toBe(expected);
  for(const status of [403,404])await expect(
    route(async()=>{throw new AppError(status,'Known detail failure.');})({...event,url})
  ).rejects.toMatchObject({status,body:{message:'Known detail failure.'}});
  await expect(route(async()=>{throw new Error('Do not load separate page data');})({...event,url,locals:{user:{id}}}))
    .rejects.toMatchObject({status:303,location:`/for-you?detail=${encodeURIComponent(href)}`});
 });
}
