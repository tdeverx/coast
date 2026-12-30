import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

/** Run a local experiment from the checkout being measured. Only the
 * throwaway database created here can ever reach the application. */
export async function withCatalogue(measure: (db: {
  sql: Bun.SQL; root:string; refreshTasteCaches: () => Promise<{refreshed:number}>
}) => Promise<void>) {
  const url = new URL(process.env.TEST_DATABASE_URL!);
  if (!['localhost', '127.0.0.1','[::1]'].includes(url.hostname)) throw Error('Local test database required');
  const admin = new Bun.SQL(url.toString(),{max:1});
  const temp = await mkdtemp(join(tmpdir(), 'coast-ensemble-'));
  const name = 'coast_ensemble_' + crypto.randomUUID().replaceAll('-', '');
  url.pathname = '/' + name;
  process.env.DATABASE_URL = url.toString();
  process.env.COAST_DATA_DIR = temp;
  const root = process.cwd() + '/src/lib/';
  const {getSql, closeDb} = await import(root + 'server/db/index.ts');
  const {refreshTasteCaches} = await import(root + 'social/taste-cache.server.ts');
  let created = false;
  try {
    await admin.unsafe('CREATE DATABASE ' + name + " TEMPLATE template0 ENCODING 'UTF8'");
    created = true;
    const migration = Bun.spawn([process.execPath,'scripts/migrate.ts'],{env:process.env,stdout:'ignore',stderr:'inherit'});
    if (await migration.exited) throw Error('Migration failed');
    const sql = getSql();
    await measure({sql,root,refreshTasteCaches});
  } finally {
    await closeDb();
    if (created) await admin.unsafe('DROP DATABASE ' + name + ' WITH (FORCE)');
    await admin.close();
    await rm(temp,{recursive:true,force:true});
  }
}
