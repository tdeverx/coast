import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { lstat, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { decryptCredential } from '../src/lib/server/security/credentials';

/** The two checks around a restore: the sealed files before it, the working copy after it. */
async function verify(snapshot: string) {
  const manifest = JSON.parse(await readFile(join(snapshot, 'manifest.json'), 'utf8'));
  if (manifest.format !== 'coast-backup-v1') throw new Error('This is not a Coast backup this version can read.');
  for (const name of ['database.cms', 'app-files.cms']) {
    const expected = manifest.files?.[name];
    const path = join(snapshot, name);
    const hash = createHash('sha256');
    for await (const chunk of createReadStream(path)) hash.update(chunk);
    if ((await lstat(path)).size !== expected?.bytes || hash.digest('hex') !== expected?.sha256)
      throw new Error(`${name} is damaged: it does not match the manifest.`);
  }
  console.log(`  ${manifest.name}, made ${manifest.completedAt} by build ${manifest.build}. Both files are intact.`);
}

async function check() {
  const sql = new Bun.SQL(process.env.DATABASE_URL!, { max: 1 });
  try {
    const [found] = await sql`select current_setting('server_encoding') as encoding,
      (select count(*)::int from users) as accounts, (select count(*)::int from works) as titles,
      (select count(*)::int from tracking_events) as history,
      (select count(*)::int from outbox_actions where state in ('pending','running','failed')) as queued,
      (select count(*)::int from drizzle.__drizzle_migrations) as migrations`;
    if (found.encoding !== 'UTF8') throw new Error('The restored database is not UTF-8.');
    if (!found.accounts || !found.migrations) throw new Error('The restored database has no Coast accounts.');
    // A database restored beside the wrong key looks healthy until a service is used.
    const sealed = await sql`select credentials from provider_connections where credentials like 'v1.%'
      union all select credentials from provider_instances where credentials like 'v1.%'`;
    for (const row of sealed) await decryptCredential(row.credentials).catch(() => {
      throw new Error('A saved service sign-in cannot be opened with the restored key.');
    });
    console.log(`  Accounts ${found.accounts}, titles ${found.titles}, history ${found.history}, queued work ${found.queued}, database updates ${found.migrations}.`);
    console.log(`  Saved service sign-ins that open with the restored key: ${sealed.length} of ${sealed.length}.`);
  } finally {
    await sql.close();
  }
}

try {
  if (process.argv[2] === 'verify') await verify(process.argv[3]);
  else await check();
} catch (error) {
  console.error('Coast restore:', error instanceof Error ? error.message : 'the check failed.');
  process.exit(1);
}
