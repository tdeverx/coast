import {expect,test} from 'bun:test';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

test('shutdown refuses new SQL pools and cached ORM access after draining', async () => {
  // A separate process leaves other tests' shared lifecycle state untouched.
  const source=String.raw`
    import {getSql,getDb,closeDb} from './src/lib/server/db';
    const sql=getSql(), db=getDb();
    globalThis[Symbol.for('coast.platform.shutdown')]={started:true};
    function refused() {
      for(const access of [getSql,getDb]) {
        let refused=false;
        try {access();}catch(error){refused=error.message==='Coast is stopping.';}
        if(!refused)process.exit(7);
      }
    }
    refused();
    await closeDb({timeout:0});
    refused();
  `;
  const child=Bun.spawn([process.execPath,'-e',source],{
    env:{...process.env,DATABASE_URL:'postgres://synthetic@127.0.0.1:65432/synthetic'},stdout:'ignore',stderr:'pipe',
  });
  expect(await child.exited).toBe(0);
  expect(await new Response(child.stderr).text()).toBe('');
});

test('a stopped server ends its process even while a service still owes an answer', async () => {
  // Container managers can give everything, the database included, five seconds.
  const directory=await mkdtemp(join(tmpdir(),'coast-shutdown-'));
  const source=String.raw`
    import {initializePlatform} from './src/lib/server/startup';
    await initializePlatform();
    const silent=Bun.listen({hostname:'127.0.0.1',port:0,socket:{data(){}}});
    silent.unref();
    void fetch('http://127.0.0.1:'+silent.port).catch(()=>{});
    await Bun.sleep(50);
    process.emit('SIGTERM');
    process.emit('sveltekit:shutdown','SIGTERM');
    setTimeout(()=>process.exit(9),4000).unref();
  `;
  try {
    const child=Bun.spawn([process.execPath,'-e',source],{
      env:{...process.env,COAST_DATA_DIR:directory,DATABASE_URL:'postgres://synthetic@127.0.0.1:65432/synthetic'},stdout:'ignore',stderr:'pipe',
    });
    expect(await child.exited, await new Response(child.stderr).text()).toBe(0);
  } finally { await rm(directory,{recursive:true,force:true}); }
}, 10_000);
