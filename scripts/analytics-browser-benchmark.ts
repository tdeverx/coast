import { chromium } from '@playwright/test';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

// Browser-only collection overhead, isolated from providers, accounts, database and rendering variability.
const temporary = await mkdtemp(join(tmpdir(), 'coast-capture-bench-'));
const entry = join(temporary,'capture.ts');
const lib = (name:string)=>JSON.stringify(resolve('src/lib/analytics/'+name+'.ts'));
await writeFile(entry,[
  'export * from '+lib('client'), 'export * from '+lib('client-visibility'), 'export * from '+lib('playback-client')
].join('\n'));
let server: ReturnType<typeof Bun.serve> | undefined;
let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
try {
  const build = await Bun.build({entrypoints:[entry],target:'browser',minify:true});
  if (!build.success) throw new Error(build.logs.join('\n'));
  const bundle = await build.outputs[0]!.text();
  const events:string[]=[];
  server=Bun.serve({hostname:'127.0.0.1',port:0,fetch:async req=>{
    const path=new URL(req.url).pathname;
    if (path==='/capture.js') return new Response(bundle,{headers:{'content-type':'text/javascript'}});
    if (path==='/video') return new Response(Bun.file('tests/fixtures/browser.mp4'),{headers:{'content-type':'video/mp4'}});
    if (path==='/api/v1/analytics/events' && req.method==='POST') {
      const body=await req.json() as {events:{type:string}[]};
      events.push(...body.events.map(row=>row.type));
      return Response.json({accepted:body.events.length});
    }
    if(path!=='/')return new Response(null,{status:404});
    return new Response('<style>*{box-sizing:border-box}body{margin:0;background:#131722}main{display:grid;grid-template-columns:repeat(8,1fr);gap:12px;padding:12px}article{height:140px;background:#36415b;color:white;border-radius:12px;display:grid;place-items:center}video{width:160px;position:fixed;right:0;top:0}</style><main></main><video muted playsinline></video><script type=module>import * as capture from "/capture.js";window.capture=capture;</script>',{headers:{'content-type':'text/html'}});
  }});
  browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
  const samples=[];
  for (let round=0; round<7; round++) for(const enabled of round%2 ? [true,false] : [false,true]) {
    const page=await browser.newPage({viewport:{width:1280,height:800}});let requests=0,analyticsCalls=0;
    page.on('request',r=>{requests++;if(r.url().endsWith('/analytics/events'))analyticsCalls++;});
    await page.goto(String(server.url));await page.waitForFunction(()=>'capture' in window);events.length=0;
    const sample=await page.evaluate(async enabled=>{
      const c=(window as unknown as {capture:typeof import('../src/lib/analytics/client')&typeof import('../src/lib/analytics/client-visibility')&typeof import('../src/lib/analytics/playback-client')}).capture;
      const ids=Array.from({length:600},()=>crypto.randomUUID()), profile=crypto.randomUUID();
      c.configureCollection(enabled?profile:undefined);
      const frame=()=>new Promise<number>(ok=>requestAnimationFrame(ok));
      const grid=document.querySelector('main')!, fragment=document.createDocumentFragment(),stops:(()=>void)[]=[];
      await frame();const start=performance.now();
      for (const [i,id] of ids.entries()) {
        const node=document.createElement('article');node.textContent='Media '+(i+1);fragment.append(node);
        if(enabled)stops.push(c.observeExposure(node,()=>c.impression({workId:id},'benchmark',i+1,'library')));
      }
      grid.append(fragment);await frame();await frame();const shelf=performance.now()-start;
      await new Promise(ok=>setTimeout(ok,1100));
      const frames:number[]=[];let last=await frame();
      for(let f=0;f<50;f++){window.scrollTo(0,(f+1)*30);const now=await frame();frames.push(now-last);last=now;}
      await new Promise(ok=>setTimeout(ok,1100));await c.flushObservations();
      const video=document.querySelector('video')!, workId=ids[0]!,source={id:crypto.randomUUID(),mediaId:workId};
      const clicked=performance.now(),attempt=c.beginAttempt(workId);c.attachAttempt(attempt,source);
      const first=new Promise<number>(done=>video.requestVideoFrameCallback(()=>{c.playbackObservation(source,'play_first_frame');done(performance.now()-clicked);}));
      video.src='/video';await video.play();const firstFrame=await first;
      await new Promise(ok=>setTimeout(ok,1200));const sampleCoverage=c.playbackCoverage();
      sampleCoverage(source,video.played,video.duration);c.playbackObservation(source,'play_exit','stopped');video.pause();await c.flushObservations();
      for(const stop of stops)stop();c.configureCollection(undefined);
      return {shelf,firstFrame,frames};
    },enabled);
    if(enabled && (!events.includes('impression') || !events.includes('play_first_frame') || !events.includes('play_coverage')))throw Error('Harness failed to observe rendered media.');
    if(!enabled && analyticsCalls)throw Error('Disabled collection emitted requests.');
    if(round>0)samples.push({...sample,enabled,requests,analyticsCalls,events:events.length});
    await page.close();
  }
  const quantile=(vals:number[],q:number)=>+vals.sort((a,b)=>a-b)[Math.ceil(vals.length*q)-1]!.toFixed(2);
  for(const enabled of [false,true]){
    const rows=samples.filter(s=>s.enabled===enabled);
    console.log(JSON.stringify({enabled,iterations:rows.length,cards:600,shelfPaintMedianMs:quantile(rows.map(x=>x.shelf),.5),scrollFrameP95Ms:quantile(rows.flatMap(x=>x.frames),.95),firstFrameMedianMs:quantile(rows.map(x=>x.firstFrame),.5),firstFrameP95Ms:quantile(rows.map(x=>x.firstFrame),.95),requestsMedian:quantile(rows.map(x=>x.requests),.5),analyticsRequestsMedian:quantile(rows.map(x=>x.analyticsCalls),.5),observationsMedian:quantile(rows.map(x=>x.events),.5)}));
  }
} finally {await browser?.close();server?.stop(true);await rm(temporary,{recursive:true,force:true});}
