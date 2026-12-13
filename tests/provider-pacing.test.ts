import { expect, test } from 'bun:test';
import { secureProviderFetch, ProviderHttpError } from '../src/lib/server/security/provider-fetch';
import { ProviderQueueTimeoutError, providerJob, requestPriority } from '../src/lib/server/security/request-priority';

test('TMDB GETs have no fixed delay while Trakt and mutations retain completion pacing', async () => {
  const original = globalThis.fetch;
  let calls = 0;
  try {
    globalThis.fetch = Object.assign(async () => {
      calls++;
      return Response.json({ ok: true });
    }, { preconnect: original.preconnect });
    const cases = [
      { provider: 'tmdb' as const, method: undefined, immediate: true },
      { provider: 'tmdb' as const, method: 'get', immediate: true },
      { provider: 'tmdb' as const, method: 'POST', immediate: false },
      { provider: 'trakt' as const, method: 'GET', immediate: false },
    ];
    for (const [index, item] of cases.entries()) {
      const port = 8800 + index;
      let first = true;
      const config = {
        baseUrl: `https://1.1.1.1:${port}`,
        approved: true,
        allowedPorts: [port],
        provider: item.provider,
        queueTimeoutMs: 60,
        beforeDispatch: async () => {
          if (first) { first = false; await Bun.sleep(300); }
        },
      };
      await secureProviderFetch(config, '/fixture', { method: item.method });
      const before = calls;
      const next = secureProviderFetch(config, '/fixture', { method: item.method });
      if (item.immediate) {
        expect((await next).status).toBe(200);
        expect(calls).toBe(before + 1);
      } else {
        await expect(next).rejects.toBeInstanceOf(ProviderQueueTimeoutError);
        expect(calls).toBe(before);
      }
    }
  } finally {
    globalThis.fetch = original;
  }
});

test('TMDB GET transport can fill eight bounded read slots before any response completes', async () => {
  const original=globalThis.fetch, controller=new AbortController(), releases:(()=>void)[]=[];
  const pending:Promise<Response>[]=[];
  let active=0,peak=0,allStarted!:()=>void;
  const ready=new Promise<void>(resolve=>allStarted=resolve);
  try {
    globalThis.fetch=Object.assign(async()=>{
      active++;peak=Math.max(peak,active);
      if(active===8)allStarted();
      try{await new Promise<void>(resolve=>releases.push(resolve));return Response.json({ok:true});}
      finally{active--;}
    },{preconnect:original.preconnect});
    for(let i=0;i<8;i++)pending.push(secureProviderFetch({baseUrl:'https://1.1.1.1:8899',approved:true,allowedPorts:[8899],provider:'tmdb'},'/read',{signal:controller.signal}));
    let watchdog:ReturnType<typeof setTimeout>|undefined;
    try{
      await Promise.race([ready,new Promise((_,reject)=>{watchdog=setTimeout(()=>reject(new Error('TMDB read slots did not overlap')),2500);})]);
    }finally{clearTimeout(watchdog);}
    expect(peak).toBe(8);
    releases.forEach(release=>release());
    expect((await Promise.all(pending)).every(response=>response.status===200)).toBe(true);
  } finally {
    controller.abort();releases.forEach(release=>release());await Promise.allSettled(pending);globalThis.fetch=original;
  }
});

test('a rate-limit header defers new reads before its response body finishes buffering',async()=>{
  const original=globalThis.fetch,controller=new AbortController();
  let body:ReadableStreamDefaultController<Uint8Array>|undefined,calls=0;
  const pending:Promise<Response>[]=[];
  try{
    globalThis.fetch=Object.assign(async()=>{
      calls++;
      if(calls===1)return new Response(new ReadableStream<Uint8Array>({start(output){body=output;}}),
        {status:429,headers:{'retry-after':'1'}});
      return Response.json({ok:true});
    },{preconnect:original.preconnect});
    const config={baseUrl:'https://1.1.1.1:8898',approved:true,allowedPorts:[8898],provider:'tmdb' as const,queueTimeoutMs:350};
    const first=secureProviderFetch(config,'/rate-limit',{signal:controller.signal});pending.push(first);
    // Reads admitted at the same time can both start before either response.
    // Let the 429 headers arrive but keep its body deliberately blocked.
    await new Promise<void>(resolve=>setImmediate(resolve));
    expect(body).toBeDefined();
    const second=secureProviderFetch(config,'/queued',{signal:controller.signal});pending.push(second);
    await expect(second).rejects.toBeInstanceOf(ProviderHttpError);
    await expect(second).rejects.toMatchObject({status:429,retryAfterSeconds:1,localDeferred:true});
    expect(calls).toBe(1);
    body!.enqueue(new TextEncoder().encode('{}'));body!.close();body=undefined;
    expect((await first).status).toBe(429);
  }finally{
    controller.abort();try{body?.close();}catch{/* The aborted body may already be closed. */}
    await Promise.allSettled(pending);globalThis.fetch=original;
  }
});

test('TMDB allows bursts but caps actual sends across rolling seconds', async () => {
  const original = globalThis.fetch;
  const starts: number[] = [];
  let checked = 0, release!: () => void;
  const gate = new Promise<void>(resolve => release = resolve);
  const config = {
    baseUrl: 'https://1.1.1.1:8897', approved: true, allowedPorts: [8897], provider: 'tmdb' as const,
    beforeDispatch: async () => {
      if (++checked === 4) release();
      await gate;
    },
  };
  try {
    globalThis.fetch = Object.assign(async () => {
      starts.push(performance.now());
      return Response.json({ok:true});
    }, {preconnect: original.preconnect});
    await Promise.all(Array.from({length: 44}, () => secureProviderFetch(config, '/read')));
    expect(starts).toHaveLength(44);
    expect(starts[39] - starts[0]).toBeLessThan(900);
    expect(starts.slice(40).every((value,i) => value - starts[i] >= 1000)).toBe(true);
    expect(starts.at(-1)! - starts[0]).toBeLessThan(3000);
  } finally {
    release();
    globalThis.fetch = original;
  }
});

test('a direct TMDB request goes before waiting bootstrap reads', async () => {
  const original = globalThis.fetch;
  const order: string[] = [];
  const config = {baseUrl: 'https://1.1.1.1:8896', approved: true, allowedPorts: [8896], provider: 'tmdb' as const};
  try {
    globalThis.fetch = Object.assign(async (url: RequestInfo | URL) => {
      order.push(new URL(String(url)).pathname);
      return Response.json({ok:true});
    }, {preconnect: original.preconnect});
    const background = providerJob.run('initial-import', () => requestPriority.run(0, () =>
      Array.from({length:10},(_,i)=>secureProviderFetch(config,'/read'+i))));
    await Promise.all([...background, secureProviderFetch(config, '/details')]);
    expect(order.indexOf('/details')).toBe(8);
  } finally {
    globalThis.fetch = original;
  }
});

test('TMDB honours a cooldown received while another request is checking permissions', async () => {
  const original = globalThis.fetch;
  const config = {baseUrl:'https://1.1.1.1:8895', approved:true, allowedPorts:[8895], provider:'tmdb' as const};
  let calls = 0, release!: () => void;
  const gate = new Promise<void>(resolve => release = resolve);
  try {
    globalThis.fetch = Object.assign(async () => {
      calls++;
      return new Response(null,{status:429,headers:{'retry-after':'1'}});
    }, {preconnect: original.preconnect});
    const pending = secureProviderFetch({...config, beforeDispatch: () => gate}, '/pending');
    expect((await secureProviderFetch(config,'/rate-limit')).status).toBe(429);
    release();
    await expect(pending).rejects.toMatchObject({status:429, retryAfterSeconds:1, localDeferred:true});
    expect(calls).toBe(1);
  } finally {
    release();
    globalThis.fetch = original;
  }
});
