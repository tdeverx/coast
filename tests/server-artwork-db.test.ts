import {test,expect,beforeAll,afterAll,spyOn} from 'bun:test';
import {getSql} from '../src/lib/server/db';
import {getConfig} from '../src/lib/server/config';
import {updateConfig} from '../src/lib/application/configuration.server';
import {serverArtwork} from '../src/lib/providers/server-artwork.server';
import {streamMusicArtwork} from '../src/lib/music/artwork.server';
import {streamArtwork} from '../src/lib/providers/artwork.server';
import {encryptCredential} from '../src/lib/server/security/credentials';
import * as instances from '../src/lib/providers/instances.server';
import * as transport from '../src/lib/server/security/provider-fetch';
import type {SessionUser} from '../src/lib/server/auth';
const run=process.env.COAST_DB_TEST==='1'?test:test.skip;
const id=crypto.randomUUID();let admin:SessionUser;
const signal=()=>new AbortController().signal;
beforeAll(async()=>{if(process.env.COAST_DB_TEST!=='1')return;await getSql()`insert into users(id,username,role) values(${id},${'cache-'+id},'admin')`;admin={id,username:'Cache fixture',role:'admin',settings:{}} as SessionUser;});
afterAll(async()=>{if(process.env.COAST_DB_TEST==='1')await getSql()`delete from users where id=${id}`;});
run('media server caching respects the configured policy, deduplicates reads and scopes private artwork by account generation',async()=>{
 let calls=0;const download=async()=>{calls++;return new Response('RIFF1234WEBPfixture',{headers:{'content-type':'image/webp'}});};
 const scope=[crypto.randomUUID(),'account','generation'];
 await updateConfig(admin,{...await getConfig(),cacheServerArtwork:false});
 await serverArtwork(scope,download,signal());await serverArtwork(scope,download,signal());expect(calls).toBe(2);
 await updateConfig(admin,{...await getConfig(),cacheServerArtwork:true});
 await Promise.all([serverArtwork(scope,download,signal()),serverArtwork(scope,download,signal())]);expect(calls).toBe(3);
 await serverArtwork(scope,download,signal());expect(calls).toBe(3);
 await serverArtwork([...scope,'replacement-generation'],download,signal());expect(calls).toBe(4);
 await updateConfig(admin,{...await getConfig(),cacheServerArtwork:false});await serverArtwork(scope,download,signal());expect(calls).toBe(5);
});
run('invalid image responses are never retained',async()=>{
 await updateConfig(admin,{...await getConfig(),cacheServerArtwork:true});let calls=0;
 const download=async()=>{calls++;return new Response('not an image',{headers:{'content-type':'image/webp'}});},scope=[crypto.randomUUID()];
 expect((await serverArtwork(scope,download,signal())).status).toBe(404);expect((await serverArtwork(scope,download,signal())).status).toBe(404);expect(calls).toBe(2);
});

run('ordinary server artwork shares one copy across authorized profiles, retaining version and permission boundaries', async () => {
  const db = getSql();
  const viewer = crypto.randomUUID(), source = crypto.randomUUID(), item = crypto.randomUUID(), media = crypto.randomUUID();
  const movie = crypto.randomUUID().replaceAll('-',''), ownerConnection = crypto.randomUUID(), viewerConnection = crypto.randomUUID();
  const path = `/api/v1/artwork/${source}/${movie}`;
  const versioned = (type:string,version='version-a')=>`${path}/${type}?tag=${version}&index=0`;
  const refs = Object.fromEntries(['primary','backdrop','logo','profile'].map(type=>[type,versioned(type)]));
  await updateConfig(admin,{...await getConfig(),cacheServerArtwork:true});
  await db`insert into users(id,username) values(${viewer},${'viewer-'+viewer})`;
  await db`insert into provider_instances(id,provider,name,base_url,server_identity) values(${source},'jellyfin','Art fixture','https://fixture.invalid','test-source')`;
  for (const [user,connection] of [[id,ownerConnection],[viewer,viewerConnection]]) {
    const token = await encryptCredential(JSON.stringify({accessToken:'test-'+user}));
    await db`insert into provider_connections(id,user_id,instance_id,external_user_id,credentials) values(${connection},${user},${source},${user},${token})`;
  }
  await db`insert into media(id,kind,title) values(${media},'movie','Test poster')`;
  await db`insert into provider_items(id,media_id,instance_id,external_id,kind,snapshot) values(${item},${media},${source},${movie},'movie',${{artwork:refs}}::jsonb)`;
  for (const [user,connection] of [[id,ownerConnection],[viewer,viewerConnection]])
    await db`insert into availability(user_id,connection_id,media_id,provider_item_id) values(${user},${connection},${media},${item})`;
  const confirm = (user:string)=>db`update availability a set verified_at=now(),
    source=jsonb_build_object('coastArtworkAccess',jsonb_build_object('generation',c.account_generation,'server','test-source'))
    from provider_connections c where a.connection_id=c.id and a.user_id=${user}`;
  await confirm(id); await confirm(viewer);
  let images=0, denied=false;
  const metadata = spyOn(instances,'instanceTransport').mockImplementation(()=>async()=>{throw Error('Unexpected item request');});
  const image = spyOn(transport,'secureProviderFetch').mockImplementation(async(_config,_path,init)=>{
    images++;
    const owner = new Headers(init?.headers).get('authorization')?.includes('test-'+id);
    if (denied && !owner) return new Response(null,{status:403});
    return new Response('RIFF1234WEBP'+(owner?'owner':'viewer'),{headers:{'content-type':'image/webp'}});
  });
  const request=(user:string,query='?tag=version-a&index=0',type='primary')=>streamArtwork(user,source,movie,type,new Request('https://fixture.invalid/art'+query));
  const body=async(user:string,query?:string,type?:string)=>(await request(user,query,type)).text();
  try {
    for (const type of ['primary','backdrop','logo']) {
      expect(await body(id,undefined,type)).toBe('RIFF1234WEBPowner');
      const shared=await request(viewer,undefined,type);
      expect(await shared.text()).toBe('RIFF1234WEBPowner');
      expect(shared.headers.get('vary')).toContain('Cookie');
    }
    expect(await body(viewer,'')).toBe('RIFF1234WEBPowner');
    expect(metadata).not.toHaveBeenCalled(); expect(images).toBe(3);
    await db`update provider_items set snapshot=${{artwork:{...refs,primary:versioned('primary','version-b')}}}::jsonb where id=${item}`;
    expect(await body(viewer,'?tag=version-b')).toBe('RIFF1234WEBPviewer');
    expect(await body(id,'?tag=version-b')).toBe('RIFF1234WEBPviewer');
    expect(images).toBe(4);
    // Older bookmarks, forged tags, a different index and profile images cannot address a shared entry.
    for (const [query,type] of [['?tag=version-a','primary'],['?tag=arbitrary','primary'],['?tag=version-a&index=1','backdrop'],['?tag=version-a','profile']]) {
      expect(await body(id,query,type)).toBe('RIFF1234WEBPowner');
      expect(await body(viewer,query,type)).toBe('RIFF1234WEBPviewer');
    }
    expect(images).toBe(12);
    await db`update provider_items set snapshot='{}'::jsonb where id=${item}`;
    expect(await body(id,'')).toBe('RIFF1234WEBPowner');
    expect(await body(viewer,'')).toBe('RIFF1234WEBPowner');
    expect(images).toBe(13);
    await db`update availability set verified_at=now()-interval '25 hours' where user_id=${viewer}`;
    denied=true;
    expect((await request(viewer,'')).status).toBe(404);
    expect(images).toBe(14);
    denied=false;
    await db`update provider_connections set account_generation=gen_random_uuid() where id=${viewerConnection}`;
    expect((await request(viewer,'')).status).toBe(404);
    expect(images).toBe(14);
    await confirm(viewer);
    expect(await body(viewer,'')).toBe('RIFF1234WEBPowner');
    expect(images).toBe(14);
    // The hourly key gives an unversioned poster a bounded lifetime.
    const clock=spyOn(Date,'now').mockReturnValue(Date.now()+3_600_000);
    try {
      expect(await body(viewer,'')).toBe('RIFF1234WEBPviewer');
      expect(await body(id,'')).toBe('RIFF1234WEBPviewer');
      expect(images).toBe(15);
    } finally { clock.mockRestore(); }
    const library=crypto.randomUUID(), census=crypto.randomUUID(), scan=crypto.randomUUID();
    const [connection]=await db`select account_generation as generation from provider_connections where id=${viewerConnection}`;
    const memberAccess={coastAccessKind:'library-cache',coastAccessGeneration:connection.generation,coastLibraryId:library,coastLibraryScanId:census};
    const marker={scanId:census,serverIdentity:'test-source',expiresAt:new Date(Date.now()+3600000).toISOString()};
    await db`update provider_instances set settings=${{screenLibraryCensus:{[library]:marker}}}::jsonb where id=${source}`;
    await db`update provider_connections set settings=${{screenAccessInherited:{accountGeneration:connection.generation,scanId:scan,libraries:{[library]:census}}}}::jsonb where id=${viewerConnection}`;
    await db`update availability set source=${memberAccess}::jsonb,scan_id=${scan} where user_id=${viewer}`;
    expect(await body(viewer,'')).toBe('RIFF1234WEBPowner');
    // Older completed personal observations use the matching folder census until a new scan stamps them directly.
    await db`update provider_connections set settings=${{userSync:{phase:'complete',accountGeneration:connection.generation,scanId:scan}}}::jsonb where id=${viewerConnection}`;
    await db`update availability set source='{"coastListed":true}'::jsonb where user_id=${viewer}`;
    const membership={screenAccess:{libraries:{[library]:{sourceType:'Library',locationType:'FileSystem',scanId:census}}}};
    await db`update provider_items set snapshot=${membership}::jsonb where id=${item}`;
    expect(await body(viewer,'')).toBe('RIFF1234WEBPowner');
    expect(images).toBe(15);
    await db`update provider_instances set settings='{}'::jsonb where id=${source}`;
    expect(await body(viewer,'')).toBe('RIFF1234WEBPviewer');
    expect(images).toBe(16);
    await updateConfig(admin,{...await getConfig(),experimentalMusic:true});
    const album = crypto.randomUUID().replaceAll('-','');
    let musicReads=0;
    metadata.mockImplementation(()=>async(path,init)=>{
      musicReads++;
      const user=path.includes('/Users/'+viewer+'/') ? viewer : id;
      expect(new Headers(init?.headers).get('authorization')).toContain('test-'+user);
      if (denied) throw new transport.ProviderHttpError(403);
      return {Id:album,Type:'MusicAlbum',Name:'Test album',ImageTags:{Primary:'album-version'}};
    });
    const music=(user:string,connection:string)=>streamMusicArtwork(user,connection,album,new Request('https://fixture.invalid/music'));
    denied=false;
    expect(await (await music(id,ownerConnection)).text()).toBe('RIFF1234WEBPowner');
    expect(await (await music(viewer,viewerConnection)).text()).toBe('RIFF1234WEBPowner');
    denied=true;
    await expect(music(viewer,viewerConnection)).rejects.toMatchObject({status:403});
    expect([musicReads,images]).toEqual([3,17]);
    await db`update availability set state='unavailable' where user_id=${id}`;
    expect((await request(id)).status).toBe(404);
    await db`update provider_connections set status='disconnected' where id=${viewerConnection}`;
    expect((await request(viewer)).status).toBe(404);
    expect(images).toBe(17);
  } finally { metadata.mockRestore(); image.mockRestore(); }
});

run('a picture the browser cancels ends inside the API, not as an error of the server', async () => {
  const {handler}=await import('../src/lib/server/api/index.server');
  const given=crypto.randomUUID();
  for(const path of [`artwork/${given}/${given.replaceAll('-','')}/primary`,'artwork/tmdb/w342/fixture.jpg']){
    const url=new URL('https://fixture.invalid/api/v1/'+path);
    const response=await handler({request:new Request(url,{signal:AbortSignal.abort()}),url,params:{path},locals:{user:admin}} as Parameters<typeof handler>[0]);
    expect(response.status).toBe(499);
  }
});
