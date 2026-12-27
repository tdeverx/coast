import { expect, test } from 'bun:test';
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile, chmod } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { captureBackup, copyBackup, pruneBackups, pruneSnapshots, recipientCertificate } from '../src/lib/backups/archive.server';
import { closeDb, getSql } from '../src/lib/server/db';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;

test('a backup is copied to another folder, checked and kept to the chosen number', async () => {
  const root = await mkdtemp(join(tmpdir(), 'coast-backup-copy-'));
  const data = join(root, 'data'), target = join(root, 'other-drive'), signal = AbortSignal.timeout(5000);
  const make = async (day: number, recorded?: string) => {
    const name = `coast-app-202612${day}033000000-${crypto.randomUUID()}`;
    const folder = join(data, 'backups', name);
    await mkdir(folder, { recursive: true });
    const files: Record<string, { bytes: number; sha256: string }> = {};
    for (const file of ['database.cms', 'app-files.cms']) {
      const bytes = `${file} ${day}`;
      await writeFile(join(folder, file), bytes);
      files[file] = { bytes: bytes.length, sha256: recorded ?? createHash('sha256').update(bytes).digest('hex') };
    }
    await writeFile(join(folder, 'manifest.json'), JSON.stringify({ format: 'coast-backup-v1', name, files }));
    return name;
  };
  try {
    const first = await make(24);
    await expect(copyBackup({ data, name: first, target, signal })).rejects.toThrow();
    await mkdir(target);
    await writeFile(join(target, 'holiday.jpg'), 'not Coast’s');
    for (const name of [first, await make(25), await make(26)]) {
      await copyBackup({ data, name, target, signal });
      await pruneSnapshots(target, 2, name);
      expect(await readFile(join(target, name, 'database.cms'), 'utf8')).toBe(await readFile(join(data, 'backups', name, 'database.cms'), 'utf8'));
    }
    expect((await readdir(target)).length).toBe(3);
    expect(await readdir(target)).not.toContain(first);
    expect(await readdir(target)).toContain('holiday.jpg');
    const damaged = await make(27, '0'.repeat(64));
    await expect(copyBackup({ data, name: damaged, target, signal })).rejects.toThrow('does not match');
    expect((await readdir(target)).length).toBe(3);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

run('Coast publishes an encrypted database and app archive that restore together', async () => {
  const root = await mkdtemp(join(tmpdir(), 'coast-backup-test-'));
  const data = join(root, 'data');
  const database = getSql();
  const url = new URL(process.env.DATABASE_URL!);
  const env = {
    PATH: process.env.PATH ?? '/usr/bin:/bin',
    PGHOST: url.searchParams.get('host') ?? url.hostname,
    PGPORT: url.port || '5432',
    PGUSER: decodeURIComponent(url.username),
    PGPASSWORD: decodeURIComponent(url.password),
    PGDATABASE: decodeURIComponent(url.pathname.slice(1)),
    PGCONNECT_TIMEOUT: '2',
  };
  const restoredName = 'coast_backup_test_' + crypto.randomUUID().replaceAll('-', '');
  const certificate = join(root, 'cert.pem');
  const key = join(root, 'key.pem');
  let restored: Bun.SQL | undefined;
  let created = false;
  const command = async (args: string[], extra: Record<string,string> = {}) => {
    const process = Bun.spawn(args, { env: {...env,...extra}, stderr: 'pipe', stdout: 'pipe', signal: AbortSignal.timeout(15_000) });
    const [output, errors, exit] = await Promise.all([
      new Response(process.stdout).text(), new Response(process.stderr).text(), process.exited,
    ]);
    if (exit) throw new Error(`${args[0]} failed: ${errors}`);
    return output;
  };
  try {
    await mkdir(join(data, 'secrets'), { recursive: true });
    await mkdir(join(data, 'avatars'));
    await writeFile(join(data, 'avatars', 'profile.png'), 'fixture avatar bytes');
    const password='RecoveryFixture123!';
    const seeded=JSON.parse(await command([process.execPath,'--eval',`
      import {createFirstAdmin} from './src/lib/server/auth/index.ts';
      import {encryptCredential} from './src/lib/server/security/credentials.ts';
      import {getSql,closeDb} from './src/lib/server/db/index.ts';
      import {defaultConfig} from './src/lib/server/config.ts';
      const db=getSql();
      await db\`insert into system_settings(key,value) values('coast',\${{...defaultConfig,developerMode:true,enableTrakt:false,enableRequests:false,registrationProvider:'none'}}::jsonb) on conflict(key) do update set value=excluded.value\`;
      const account=await createFirstAdmin({username:'recovery-fixture',password:process.env.RECOVERY_FIXTURE_PASSWORD!,displayName:'Zoë 東京 🎬'});
      const cipher=await encryptCredential('restore-fixture-only');
      const [provider]=await db\`insert into provider_instances(provider,name,base_url,credentials) values('tmdb','Recovery fixture','https://fixture.invalid',\${cipher}) returning id\`;
      const [work]=await db\`insert into media(kind,title) values('movie','Le cinéma 東京') returning id\`;
      await db\`insert into tracking_events(user_id,media_id,action) values(\${account.user.id},\${work.id},'watch')\`;
      await db\`insert into outbox_actions(user_id,kind,payload,state) values(\${account.user.id},'recovery-fixture',\${{fixture:true}}::jsonb,'pending')\`;
      console.log(JSON.stringify({user:account.user.id,work:work.id,provider:provider.id}));await closeDb();
    `],{DATABASE_URL:url.toString(),COAST_DATA_DIR:data,RECOVERY_FIXTURE_PASSWORD:password}));
    await database`create table coast_backup_fixture (value text not null)`;
    await database`insert into coast_backup_fixture values ('fixture row')`;
    await command(['openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes',
      '-subj', '/CN=Coast Backup Fixture', '-keyout', key, '-out', certificate, '-days', '1']);
    const recipient = await readFile(certificate, 'utf8');
    expect(() => recipientCertificate(recipient + '-----BEGIN PRIVATE KEY-----')).toThrow();
    await expect(captureBackup({ data, recipient, database: { ...env, PGPORT: '1' },
      signal: AbortSignal.timeout(8000) })).rejects.toThrow('Archive capture');
    expect(await readdir(join(data, 'backups'))).toEqual([]);

    const snapshot = await captureBackup({ data, recipient, database: env, signal: AbortSignal.timeout(15_000) });
    const folder = join(data, 'backups', snapshot.name);
    const manifest = JSON.parse(await readFile(join(folder, 'manifest.json'), 'utf8'));
    expect(manifest.format).toBe('coast-backup-v1');
    expect(manifest.name).toBe(snapshot.name);
    expect(manifest.files['database.cms'].sha256).toMatch(/^[0-9a-f]{64}$/);
    for(const name of ['database.cms','app-files.cms']){
      const bytes=await readFile(join(folder,name));
      expect(createHash('sha256').update(bytes).digest('hex')).toBe(manifest.files[name].sha256);
      expect(bytes.length).toBe(manifest.files[name].bytes);
    }
    const dump = join(root, 'restore.dump');
    const archive = join(root, 'restore.tar.gz');
    for (const [input, output] of [['database.cms', dump], ['app-files.cms', archive]]) {
      await command(['openssl', 'cms', '-decrypt', '-inform', 'DER', '-binary', '-inkey', key,
        '-in', join(folder, input), '-out', output]);
    }
    await database.unsafe(`create database ${restoredName} template template0 encoding 'UTF8'`);
    created = true;
    await command(['pg_restore', '--exit-on-error', '--no-owner', '--no-privileges',
      '-d', restoredName, dump]);
    url.pathname = '/' + restoredName;
    restored = new Bun.SQL(url.toString());
    expect((await restored`select value from coast_backup_fixture`)[0].value).toBe('fixture row');
    const restoredData=join(root,'restored-data');
    await mkdir(restoredData,{mode:0o700});
    await command(['tar','-xzf',archive,'-C',restoredData]);
    await chmod(join(restoredData,'secrets'),0o700);
    await chmod(join(restoredData,'secrets','credentials.key'),0o600);
    expect(await readFile(join(restoredData,'secrets','credentials.key'))).toEqual(await readFile(join(data,'secrets','credentials.key')));
    expect(await command(['tar', '-xOzf', archive, 'avatars/profile.png'])).toBe('fixture avatar bytes');
    const recoveredEnv={DATABASE_URL:url.toString(),COAST_DATA_DIR:restoredData,RECOVERY_FIXTURE_PASSWORD:password};
    const recovered=JSON.parse(await command([process.execPath,'--eval',`
      import {login,authenticateSession} from './src/lib/server/auth/index.ts';
      import {decryptCredential} from './src/lib/server/security/credentials.ts';
      import {getSql,closeDb} from './src/lib/server/db/index.ts';
      const db=getSql(),session=await login({username:'recovery-fixture',password:process.env.RECOVERY_FIXTURE_PASSWORD!});
      const signedIn=await authenticateSession(session.token);
      const [provider]=await db\`select credentials from provider_instances where provider='tmdb'\`;
      const [counts]=await db\`select (select count(*)::int from tracking_events where action='watch') as watches,(select count(*)::int from outbox_actions where state='pending') as pending,current_setting('server_encoding') as encoding\`;
      console.log(JSON.stringify({user:signedIn?.user.id,name:signedIn?.user.settings.profile?.displayName,credential:await decryptCredential(provider.credentials)==='restore-fixture-only',...counts}));await closeDb();
    `],recoveredEnv));
    expect(recovered).toEqual({user:seeded.user,name:'Zoë 東京 🎬',credential:true,watches:1,pending:1,encoding:'UTF8'});
    if(process.env.COAST_TEST_RECOVERED_APP==='1'){
      const reservation=Bun.serve({hostname:'127.0.0.1',port:0,fetch:()=>new Response(null)});
      const port=reservation.port!;await reservation.stop(true);
      const origin=`http://127.0.0.1:${port}`;
      const app=Bun.spawn([process.execPath,'build/index.js'],{env:{...process.env,...recoveredEnv,HOST:'127.0.0.1',PORT:String(port),ORIGIN:origin,
        COAST_TASTE_PREVIEW_USER:seeded.user,COAST_TASTE_PREVIEW_DATABASE:restoredName},stdout:'ignore',stderr:'pipe'});
      const stderr=new Response(app.stderr).text();
      try{
        let ready=false;
        for(let i=0;i<100;i++){
          if(app.exitCode!==null)throw new Error('Recovered application stopped before readiness.');
          try{ready=(await fetch(origin+'/api/v1/health')).ok;}catch{}
          if(ready)break;await Bun.sleep(100);
        }
        expect(ready).toBe(true);
        // The enhanced login form uses Kit's JSON action protocol: the HTTP
        // response is 200 while the successful redirect retains its own 303.
        const signedIn=await fetch(origin+'/login',{method:'POST',redirect:'manual',headers:{origin,accept:'application/json','content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({username:'recovery-fixture',password})});
        expect(signedIn.status).toBe(200);
        expect(await signedIn.json()).toMatchObject({type:'redirect',status:303,location:'/for-you'});
        const cookie=signedIn.headers.get('set-cookie')?.match(/coast_session=[^;]+/)?.[0];
        expect(cookie).toBeDefined();
        expect((await fetch(origin+'/for-you',{headers:{cookie:cookie!}})).status).toBe(200);
        const change=await fetch(origin+'/api/v1/tracking',{method:'POST',headers:{origin,cookie:cookie!,'content-type':'application/json'},body:JSON.stringify({mediaId:seeded.work,action:'favourite',value:true})});
        expect(change.status).toBe(200);
        const [tracked]=await restored`select favourite from tracking_state where user_id=${seeded.user} and media_id=${seeded.work}`;
        expect(tracked.favourite).toBe(true);
        expect((await restored`select count(*)::int as n from tracking_events where action='watch'`)[0].n).toBe(1);
        console.log('Recovered production app: readiness, password login, authenticated page, tracking and retained watch passed.');
      }finally{
        const force=setTimeout(()=>app.kill('SIGKILL'),5000);
        try{app.kill('SIGTERM');await app.exited;await stderr;}
        finally{clearTimeout(force);}
      }
    }

    const legacy = join(data, 'backups', 'coast-2026-11-03');
    await mkdir(legacy);
    await pruneBackups(data, 1, snapshot.name);
    expect((await readdir(join(data, 'backups'))).sort()).toEqual(['coast-2026-11-03', snapshot.name].sort());
  } finally {
    await restored?.close();
    if (created) await database.unsafe(`drop database ${restoredName} with (force)`);
    await closeDb();
    await rm(root, { recursive: true, force: true });
  }
});
