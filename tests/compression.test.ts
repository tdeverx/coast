import {expect,test} from 'bun:test';
import {gunzipSync} from 'node:zlib';
import {acceptsGzip,compressed} from '../src/lib/server/compression';

const ask=(accept:string|null='gzip, deflate, br',method='GET')=>new Request('http://localhost/',{method,headers:accept===null?{}:{'accept-encoding':accept}});

test('answers and pages are packed for a browser that can open them',async()=>{
  const value={items:Array.from({length:200},(_,n)=>({n,title:'Title '+n}))};
  const packed=compressed(ask(),Response.json(value,{headers:{'cache-control':'private, no-store'}}));
  expect(packed.headers.get('content-encoding')).toBe('gzip');
  expect(packed.headers.get('content-type')).toContain('application/json');
  expect(packed.headers.get('cache-control')).toBe('private, no-store');
  expect(packed.headers.get('vary')).toBe('Accept-Encoding');
  const bytes=new Uint8Array(await packed.arrayBuffer()),plain=JSON.stringify(value);
  expect(bytes.byteLength).toBeLessThan(plain.length/3);
  expect(gunzipSync(bytes).toString()).toBe(plain);
});

test('everything else is left alone',async()=>{
  const body='x'.repeat(5000),json={'content-type':'application/json'};
  for(const [request,response] of [
    [ask(null),new Response(body,{headers:json})],
    [ask('br'),new Response(body,{headers:json})],
    [ask('gzip;q=0, br'),new Response(body,{headers:json})],
    [ask(undefined,'POST'),new Response(body,{headers:json})],
    [ask(),new Response(body,{status:206,headers:json})],
    [ask(),new Response(body,{headers:{...json,'content-disposition':'attachment'}})],
    [ask(),new Response(body,{headers:{...json,'content-encoding':'br'}})],
    [ask(),new Response(body,{headers:{'content-type':'text/event-stream'}})],
    [ask(),new Response(body,{headers:{'content-type':'application/x-ndjson'}})],
    [ask(),new Response(body,{headers:{'content-type':'image/webp'}})],
  ] as const){
    expect(compressed(request,response)).toBe(response);
    expect(await response.text()).toBe(body);
  }
  expect(acceptsGzip('deflate, GZIP;q=0.5')).toBe(true);
});

test('a page that fills in later sends each part at once, and stops when the reader leaves',async()=>{
  let more!:ReadableStreamDefaultController<Uint8Array>,left=false;
  const page=new ReadableStream<Uint8Array>({start(controller){more=controller;},cancel(){left=true;}});
  const reader=compressed(ask(),new Response(page,{headers:{'content-type':'text/html'}})).body!.pipeThrough(new DecompressionStream('gzip')).getReader();
  const text=async()=>new TextDecoder().decode((await reader.read()).value);
  more.enqueue(new TextEncoder().encode('<main>first</main>'));
  expect(await text()).toBe('<main>first</main>');
  more.enqueue(new TextEncoder().encode('<script>later</script>'));
  expect(await text()).toBe('<script>later</script>');
  await reader.cancel();
  await Bun.sleep(20);
  expect(left).toBe(true);
});
