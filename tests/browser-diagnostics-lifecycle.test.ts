import {expect,test} from 'bun:test';
import {moduleUrl} from './fixtures/ui-script';

const original=(await Bun.file(new URL('../src/lib/ui/diagnostics.ts',import.meta.url)).text())
 .replace("from '#lib/diagnostics.js'",`from ${JSON.stringify(import.meta.resolve('../src/lib/diagnostics'))}`);
const {installBrowserDiagnostics,browserDiagnostic,glassStopped}=await import(moduleUrl(new Bun.Transpiler({loader:'ts'}).transformSync(original)));
const settle=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};

test('diagnostic polling has one visible request, resumes once, aborts teardown and ignores late replies',async()=>{
 const previous={window:globalThis.window,document:globalThis.document,fetch:globalThis.fetch,setInterval:globalThis.setInterval,clearInterval:globalThis.clearInterval};
 const win=new EventTarget(),doc=Object.assign(new EventTarget(),{hidden:false}),timers=new Set<()=>void>();
 const requests:{signal?:AbortSignal|null;finish:(response:Response)=>void}[]=[];
 globalThis.window=win as unknown as Window&typeof globalThis;globalThis.document=doc as unknown as Document;
 globalThis.setInterval=((callback:()=>void)=>{timers.add(callback);return callback;})as unknown as typeof setInterval;
 globalThis.clearInterval=((callback:()=>void)=>timers.delete(callback))as unknown as typeof clearInterval;
 globalThis.fetch=((_input:unknown,init?:RequestInit)=>new Promise<Response>(finish=>requests.push({signal:init?.signal,finish})))as typeof fetch;
 let stop=()=>{};
 try{
  stop=installBrowserDiagnostics();expect(requests).toHaveLength(1);
  const tick=()=>[...timers].forEach(callback=>callback());
  for(let i=0;i<20;i++)tick();expect(requests).toHaveLength(1);
  requests[0].finish(new Response(null,{headers:{'x-coast-diagnostic-level':'off'}}));await settle();
  doc.hidden=true;for(let i=0;i<20;i++)tick();expect(requests).toHaveLength(1);
  doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));expect(requests).toHaveLength(2);
  stop();expect(requests[1].signal?.aborted).toBe(true);expect(timers.size).toBe(0);
  requests[1].finish(new Response(null,{headers:{'x-coast-diagnostic-level':'trace'}}));await settle();
  browserDiagnostic('browser.error');expect(requests).toHaveLength(2);
  doc.dispatchEvent(new Event('visibilitychange'));win.dispatchEvent(new Event('error'));tick();expect(requests).toHaveLength(2);
 }finally{stop();Object.assign(globalThis,previous);}
});

test('repeated image failures share one warning and leave runtime and stylesheet errors visible', async () => {
 const previous={window:globalThis.window,document:globalThis.document,fetch:globalThis.fetch,Element:globalThis.Element};
 const win=new EventTarget(),doc=Object.assign(new EventTarget(),{hidden:false});
 class ElementFixture { constructor(readonly tagName: string) {} }
 const reports: unknown[]=[];
 Object.assign(globalThis,{window:win,document:doc,Element:ElementFixture,fetch:async (_url: string,init?: RequestInit)=>{
  if(init?.body)reports.push(JSON.parse(String(init.body)));
  return new Response(null,{headers:{'x-coast-diagnostic-level':'info'}});
 }});
 const stop=installBrowserDiagnostics();
 try {
  await settle();
  const resourceError=(tag: string) => {
   const event=new Event('error');
   Object.defineProperty(event,'target',{value:new ElementFixture(tag)});
   win.dispatchEvent(event);
  };
  for(let index=0;index<80;index++)resourceError('IMG');
  resourceError('LINK');
  win.dispatchEvent(new Event('error'));
  expect(reports).toEqual([
   {event:'browser.image-failed',fields:{browserSource:'image'}},
   {event:'browser.error',fields:{failure:'unexpected',browserSource:'style'}},
   {event:'browser.error',fields:{failure:'unexpected',browserSource:'runtime'}},
  ]);
 }finally{stop();Object.assign(globalThis,previous);}
});

test('a script error says which page and which line of Coast, never its message, and a size notice says nothing', async () => {
 const previous={window:globalThis.window,document:globalThis.document,fetch:globalThis.fetch,Element:globalThis.Element};
 const locationDescriptor=Object.getOwnPropertyDescriptor(globalThis,'location');
 const win=new EventTarget(),doc=Object.assign(new EventTarget(),{hidden:false}),reports: unknown[]=[];
 Object.assign(globalThis,{window:win,document:doc,Element:class {},fetch:async (_url: string,init?: RequestInit)=>{
  if(init?.body)reports.push(JSON.parse(String(init.body)));
  return new Response(null,{headers:{'x-coast-diagnostic-level':'info'}});
 }});
 Object.defineProperty(globalThis,'location',{configurable:true,value:{pathname:'/people/private-name'}});
 const stop=installBrowserDiagnostics();
 try {
  await settle();
  win.dispatchEvent(new ErrorEvent('error',{message:'ResizeObserver loop completed with undelivered notifications.'}));
  const cause=new TypeError('private title');
  cause.stack='TypeError: private title\n    at draw (https://private.host/_app/immutable/chunks/Ab-1_c.js:12:345)';
  win.dispatchEvent(new ErrorEvent('error',{message:'private title',error:cause}));
  win.dispatchEvent(new ErrorEvent('error',{message:'private title',filename:'https://private.host/people/private-name',lineno:1,colno:2}));
  expect(reports).toEqual([
   {event:'browser.error',fields:{failure:'unexpected',browserSource:'runtime',browserError:'TypeError',codePlace:'chunks/Ab-1_c.js:12:345',operation:'people'}},
   {event:'browser.error',fields:{failure:'unexpected',browserSource:'runtime',operation:'people'}},
  ]);
  expect(JSON.stringify(reports)).not.toContain('private');
 }finally{
  stop();Object.assign(globalThis,previous);
  if(locationDescriptor)Object.defineProperty(globalThis,'location',locationDescriptor);
  else Reflect.deleteProperty(globalThis,'location');
 }
});

test('invitation playback never posts to account diagnostics',()=>{
 const locationDescriptor=Object.getOwnPropertyDescriptor(globalThis,'location');
 const previous=globalThis.fetch;
 const requests:string[]=[];
 globalThis.fetch=((path:string)=>{requests.push(path);return Promise.resolve(new Response());})as typeof fetch;
 try {
  for(const pathname of ['/share','/share/','/library']){
   Object.defineProperty(globalThis,'location',{configurable:true,value:{pathname}});
   browserDiagnostic('playback.failed');
  }
  expect(requests).toEqual(['/api/v1/diagnostics']);
 }finally{
  globalThis.fetch=previous;
  if(locationDescriptor)Object.defineProperty(globalThis,'location',locationDescriptor);
  else Reflect.deleteProperty(globalThis,'location');
 }
});

test('glass that stopped says why, for how long it stood and how much was held, and nothing of the page', () => {
 const locationDescriptor=Object.getOwnPropertyDescriptor(globalThis,'location'),previous=globalThis.fetch,reports: unknown[]=[];
 globalThis.fetch=((_path: string,init?: RequestInit)=>{reports.push(JSON.parse(String(init?.body)));return Promise.resolve(new Response());})as typeof fetch;
 Object.defineProperty(globalThis,'location',{configurable:true,value:{pathname:'/media/private-title'}});
 try {
  const cause=new TypeError('private title');
  cause.stack='TypeError: private title\n    at draw (https://private.host/_app/immutable/chunks/Ab-1_c.js:12:345)';
  glassStopped({why:'taken',cards:2,bytes:300_000_000,stood:90_000});
  glassStopped({why:'broken',cards:1,bytes:4,stood:0,cause});
  expect(reports).toEqual([
   {event:'browser.glass-stopped',fields:{glassStop:'taken',graphicsCards:2,graphicsBytes:300_000_000,uptimeMs:90_000,operation:'media'}},
   {event:'browser.glass-stopped',fields:{glassStop:'broken',graphicsCards:1,graphicsBytes:4,uptimeMs:0,operation:'media',browserError:'TypeError',codePlace:'chunks/Ab-1_c.js:12:345'}},
  ]);
  expect(JSON.stringify(reports)).not.toContain('private');
 }finally{
  globalThis.fetch=previous;
  if(locationDescriptor)Object.defineProperty(globalThis,'location',locationDescriptor);
  else Reflect.deleteProperty(globalThis,'location');
 }
});
