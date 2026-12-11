import {expect,test} from 'bun:test';
// @ts-expect-error The rune test runtime has no public declarations.
import * as runtime from 'svelte/internal/client';
import {compileRunes,moduleUrl,resourceUrl} from './fixtures/ui-script';
const routeUrl=moduleUrl(compileRunes(`export const page=$state({url:new URL('http://fixture/for-you'),data:{user:{id:'viewer'},capabilities:{social:true},experimentalBooks:true,experimentalComics:true,experimentalGaming:true,experimentalMusic:true,contentRevision:{social:'one'}}});`));
const lifecycleUrl=moduleUrl(`export {untrack} from '${import.meta.resolve('svelte/internal/client')}';const hooks=[];export const onDestroy=fn=>hooks.push(fn);export const destroy=()=>hooks.splice(0).forEach(fn=>fn());`);
const refreshUrl=moduleUrl(compileRunes(await Bun.file(new URL('../src/lib/ui/shelves/refresh.svelte.ts',import.meta.url)).text())
 .replaceAll("from 'svelte'",`from '${lifecycleUrl}'`));
const clientUrl=moduleUrl(`export let delivery;export const set=next=>delivery=next;export const useClient=()=>({api:(...args)=>delivery(...args)});`);
const client=await import(clientUrl),lifecycle=await import(lifecycleUrl);
const code=compileRunes((await Bun.file(new URL('../src/lib/ui/shelves/social.svelte.ts',import.meta.url)).text())
 .replaceAll('$app/state',routeUrl).replaceAll('#lib/ui/client-context.js',clientUrl).replaceAll('#lib/ui/resource.svelte.js',resourceUrl)
 .replaceAll('$app/navigation',moduleUrl('export const goto=async()=>{};'))
 .replaceAll('#lib/ui/media-navigation.js',moduleUrl('export const navigateMedia=async()=>{};'))
 .replaceAll('#lib/ui/detail-section.svelte.js',moduleUrl('export const useShelfLocation=()=>({embedded:true});'))
 .replaceAll('#lib/ui/filter-options.js',import.meta.resolve('../src/lib/ui/filter-options'))
 .replaceAll('#lib/ui/content-revision.svelte.js',moduleUrl('export const contentRevisionKey=data=>data.contentRevision.social;'))
 .replaceAll('./refresh.svelte.js',refreshUrl)
 .replaceAll('#lib/social/model.js',import.meta.resolve('../src/lib/social/model'))
 .replaceAll('#lib/experimental.js',import.meta.resolve('../src/lib/experimental')).replaceAll("from 'svelte'",`from '${lifecycleUrl}'`));
const {createSocialSource}:typeof import('../src/lib/ui/shelves/social.svelte')=await import(moduleUrl(code));
const settle=async()=>{for(let i=0;i<8;i++){runtime.flush();await Promise.resolve();}};
const feed=(id:string,more=false)=>({items:[{id,title:id,kind:'book',entryId:id}],hasMore:more,next:more?{before:'2026-10-01T00:00:00Z',beforeId:'00000000-0000-4000-8000-000000000001',beforeKnown:'true'}:null});

test('item Activity stays lazy, sends its work filter on every cursor request and cancels replaced work',async()=>{
 const calls:{url:URL;signal:AbortSignal;finish:(value:ReturnType<typeof feed>)=>void}[]=[];
 client.set((path:string,_body:unknown,_method:string,options:{signal:AbortSignal})=>new Promise(resolve=>calls.push({url:new URL(path,'http://fixture'),signal:options.signal,finish:resolve})));
 const options=runtime.state({type:'social' as const,category:'reading',workId:'book-a',layout:'grid' as const,mediums:true});
 let source!:ReturnType<typeof createSocialSource>;
 const dispose=runtime.effect_root(()=>source=createSocialSource(()=>runtime.get(options)));runtime.flush();
 try{
  expect(calls).toHaveLength(0);
  const first=source.load();expect(calls[0].url.searchParams.get('workId')).toBe('book-a');calls[0].finish(feed('event-1',true));await first;
  const more=source.load(2,true);expect(calls[1].url.searchParams.get('workId')).toBe('book-a');expect(calls[1].url.searchParams.get('beforeId')).toBe('00000000-0000-4000-8000-000000000001');
  runtime.set(options,{...runtime.get(options),workId:'book-b'});await settle();
  expect(calls[1].signal.aborted).toBe(true);expect(source.items).toEqual([]);expect(calls[2].url.searchParams.get('workId')).toBe('book-b');expect(calls[2].url.searchParams.has('before')).toBe(false);
  calls[1].finish(feed('stale'));await more;expect(source.items).toEqual([]);
  calls[2].finish({...feed('book-b'),items:[]});await settle();expect(calls).toHaveLength(3);expect(source.items).toEqual([]);
 }finally{lifecycle.destroy();dispose();}
});

test('merged Activity segments preserve their selection in links/cursors and cancel old filter delivery',async()=>{
 const calls:{url:URL;signal:AbortSignal;finish:(value:unknown)=>void}[]=[];
 client.set((path:string,_body:unknown,_method:string,options:{signal:AbortSignal})=>new Promise(resolve=>calls.push({url:new URL(path,'http://fixture'),signal:options.signal,finish:resolve})));
 const options={type:'social' as const,category:'screen',workId:'movie',relationship:'all' as const,relationshipKind:'movie',href:'/media/movie?section=activity',layout:'row' as const};
 let source!:ReturnType<typeof createSocialSource>;const dispose=runtime.effect_root(()=>source=createSocialSource(()=>options));runtime.flush();
 try{
  expect(source.filters[0].options?.map(option=>option.label)).toEqual(['All','Watched','Watching','Watchlist','Lists','Favourites']);
  source.filters[0].change('favourites');await settle();expect(calls).toHaveLength(1);expect(calls[0].url.searchParams.get('relationship')).toBe('favourites');
  calls[0].finish({...feed('favourite',true),next:{before:'1970-01-01T00:00:00Z',beforeId:'00000000-0000-4000-8000-000000000001',beforeKnown:'false',beforeRelationship:'true'}});await settle();
  const append=source.load(2,true);expect(calls[1].url.searchParams.get('beforeRelationship')).toBe('true');expect(calls[1].url.searchParams.get('relationship')).toBe('favourites');
  source.filters[0].change('lists');await settle();expect(calls).toHaveLength(3);expect(calls[1].signal.aborted).toBe(true);expect(calls[2].url.searchParams.has('before')).toBe(false);expect(calls[2].url.searchParams.has('beforeRelationship')).toBe(false);expect(source.items).toEqual([]);
  calls[1].finish(feed('stale'));await append;expect(source.items).toEqual([]);calls[2].finish(feed('listed'));await settle();expect(source.items.map(item=>item.id)).toEqual(['listed']);expect(source.href).toBe('/media/movie?section=activity&relationship=lists');
 }finally{lifecycle.destroy();dispose();}
});

test('the same Activity control uses medium-specific relationship labels',()=>{
 for(const [kind,labels] of Object.entries({book:['Read','Reading','To read'],comic:['Read','Reading','To read'],game:['Played','Playing','Backlog'],album:['Listened','Listening','Saved for later'],track:['Listened','Listening','Saved for later'],artist:['Listened','Listening','Saved for later']})){
  let source!:ReturnType<typeof createSocialSource>;const dispose=runtime.effect_root(()=>source=createSocialSource(()=>({type:'social',workId:'item',relationship:'all',relationshipKind:kind})));runtime.flush();
  try{expect(source.filters[0].options?.slice(1,4).map(option=>option.label)).toEqual(labels);}finally{lifecycle.destroy();dispose();}
 }
});

test('horizontal Activity exposes its cursor and appends beyond the old preview without duplicate events',async()=>{
 const paths:URL[]=[];
 client.set(async(path:string)=>{paths.push(new URL(path,'http://fixture'));return {...feed('last',paths.length===1),items:Array.from({length:60},(_,index)=>({id:`work-${index}`,entryId:`event-${index+(paths.length===1?0:59)}`,title:'Activity',kind:'book'}))};});
 let source!:ReturnType<typeof createSocialSource>;const dispose=runtime.effect_root(()=>source=createSocialSource(()=>({type:'social',category:'reading',layout:'row'})));runtime.flush();
 try{
  await source.load();expect(source.items).toHaveLength(60);expect(source.pagination).toEqual({kind:'cursor',hasMore:true});
  await source.load(2,true);expect(paths[1].searchParams.has('beforeId')).toBe(true);expect(source.items).toHaveLength(119);expect(source.pagination).toEqual({kind:'cursor',hasMore:false});
 }finally{lifecycle.destroy();dispose();}
});

test('an exhausted horizontal Activity cursor does not trigger an unrelated all-media probe',async()=>{
 const paths:string[]=[];client.set(async(path:string)=>{paths.push(path);return paths.length===1?feed('first',true):{...feed('last'),items:[]};});
 let source!:ReturnType<typeof createSocialSource>;const dispose=runtime.effect_root(()=>source=createSocialSource(()=>({type:'social',category:'reading',mediums:true,layout:'row'})));runtime.flush();
 try{
  await source.load();await source.load(2,true);
  expect(paths).toHaveLength(2);expect(source.items.map(item=>item.id)).toEqual(['first']);expect(source.pagination).toEqual({kind:'cursor',hasMore:false});
 }finally{lifecycle.destroy();dispose();}
});

test('Activity fences previous viewers immediately, cancels their cursors and retains no cards after a failed replacement',async()=>{
 const {page}=await import(routeUrl);client.set(async()=>feed('private',true));
 let source!:ReturnType<typeof createSocialSource>;const dispose=runtime.effect_root(()=>source=createSocialSource(()=>({type:'social',category:'reading'})));runtime.flush();
 let finish!:(value:ReturnType<typeof feed>)=>void,signal!:AbortSignal;
 try{
  await source.load();expect(source.items[0].id).toBe('private');
  client.set((_path:string,_body:unknown,_method:string,options:{signal:AbortSignal})=>{signal=options.signal;return new Promise(resolve=>finish=resolve);});
  const old=source.load(2,true);const stale=finish,oldSignal=signal;
  client.set(async()=>{throw Error('Temporary');});page.data.user={id:'replacement-viewer'};
  expect(source.items).toEqual([]);await settle();expect(oldSignal.aborted).toBe(true);expect(source.error).toBe('Temporary');
  stale(feed('late private'));await old;expect(source.items).toEqual([]);
 }finally{lifecycle.destroy();dispose();page.data.user={id:'viewer'};}
});

test('Activity audience and menu selections restart the cursor, preserve links and reject late filter delivery',async()=>{
 const calls:{url:URL;signal:AbortSignal;finish:(value:ReturnType<typeof feed>)=>void}[]=[];
 client.set((path:string,_body:unknown,_method:string,options:{signal:AbortSignal})=>new Promise(resolve=>calls.push({url:new URL(path,'http://fixture'),signal:options.signal,finish:resolve})));
 let source!:ReturnType<typeof createSocialSource>;const dispose=runtime.effect_root(()=>source=createSocialSource(()=>({type:'social',category:'screen',audience:'friends'})));runtime.flush();
 try{
  expect(calls).toHaveLength(0);expect(source.filters).toEqual([]);expect(source.controls.find(control=>control.label==='Audience')?.options?.map(option=>option.label)).toEqual(['Me and friends','Friends','Me']);
  expect(source.controls.map(control=>control.label)).toEqual(['Audience','Media type','Activity type','Time period']);
  const first=source.load();calls[0].finish(feed('all',true));await first;
  const more=source.load(2,true);source.controls.find(control=>control.label==='Audience')!.change('you');expect(calls[1].signal.aborted).toBe(true);expect(source.items).toEqual([]);
  expect(calls[2].url.searchParams.get('audience')).toBe('you');expect(calls[2].url.searchParams.has('before')).toBe(false);
  source.controls.find(control=>control.label==='Activity type')!.change('ratings');expect(calls[2].signal.aborted).toBe(true);
  expect(calls[3].url.searchParams.get('activityType')).toBe('ratings');expect(calls[3].url.searchParams.get('category')).toBe('screen');
  calls[3].finish(feed('ratings',true));await settle();calls[1].finish(feed('late all'));calls[2].finish(feed('late friends'));await more;await settle();
  expect(source.items.map(item=>item.id)).toEqual(['ratings']);
  const href=new URL(source.href!,'http://fixture');expect(href.searchParams.get('audience')).toBe('you');expect(href.searchParams.get('activityType')).toBe('ratings');expect(href.searchParams.get('view')).toBe('watch');
  const next=source.load(2,true);expect(calls[4].url.searchParams.get('audience')).toBe('you');expect(calls[4].url.searchParams.get('activityType')).toBe('ratings');expect(calls[4].url.searchParams.has('before')).toBe(true);calls[4].finish(feed('older'));await next;
 }finally{lifecycle.destroy();dispose();}
});

test('For You Activity loads only the selected medium and clears incompatible filters on a switch',async()=>{
 const {page}=await import(routeUrl);
 const paths:URL[]=[];
 client.set(async(path:string)=>{paths.push(new URL(path,'http://fixture'));return {...feed('empty'),items:[]};});
 let source!:ReturnType<typeof createSocialSource>;
 const dispose=runtime.effect_root(()=>source=createSocialSource(()=>({type:'social',category:'screen',mediums:true,audience:'all'})));runtime.flush();
 try{
  expect(source.filters[0]).toMatchObject({type:'segments',value:'screen'});
  expect(source.filters[0].options?.map(option=>option.label)).toEqual(['Watching','Playing','Listening','Reading']);
  await source.load();
  expect(paths).toHaveLength(1);
  expect(paths[0].searchParams.get('audience')).toBe('all');
  source.controls.find(control=>control.label==='Media type')!.change('movie');
  source.controls.find(control=>control.label==='Activity type')!.change('progress');
  source.controls.find(control=>control.label==='Time period')!.change('month');
  source.filters[0].change('music');
  await settle();
  expect(paths).toHaveLength(5);
  const next=paths[4].searchParams;
  expect(Object.fromEntries(next)).toEqual({category:'music',audience:'all',mediaKind:'all',period:'month',activityType:'all'});
  expect(source.controls.find(control=>control.label==='Media type')?.options?.map(option=>option.value)).toEqual(['all','album','track']);
  expect(new URL(source.href!,'http://fixture').searchParams.get('view')).toBe('listen');
  source.filterReset!.run();await settle();
  expect(paths[5].searchParams.get('category')).toBe('music');
  source.controls.find(control=>control.label==='Media type')!.change('album');await settle();
  page.data.experimentalMusic=false;await settle();
  expect(paths).toHaveLength(8);
  expect(Object.fromEntries(paths[7].searchParams)).toMatchObject({category:'screen',mediaKind:'all'});
  expect(source.filters[0].options?.map(option=>option.label)).toEqual(['Watching','Playing','Reading']);
 }finally{lifecycle.destroy();dispose();page.data.experimentalMusic=true;}
});

// Games follow the landscape screen-activity presentation, rather than catalogue posters.
test('game Activity uses landscape backdrops in both row and full-grid presentations',()=>{
 for(const layout of ['row','grid'] as const){
  let source!:ReturnType<typeof createSocialSource>;
  const dispose=runtime.effect_root(()=>source=createSocialSource(()=>({type:'social',category:'game',layout})));runtime.flush();
  try{expect(source.shape).toBe('fanart');expect(source.artworkStyle).toBe('backdrop');}
  finally{lifecycle.destroy();dispose();}
 }
});
