import { getSql } from '../db';

/** By hand: a smaller table is not worth it, and one that is half full fills up again by itself. */
const LEAST = 32 * 1024 * 1024, FULL = 0.5;
/** How large a table was after it was packed. Guessed wrong it would otherwise be packed every hour. */
const packed = new Map<string, number>();

/** PostgreSQL uses the room of deleted rows again, but never gives it back and reads past it each time. One table at a time is written anew, while everyone goes on reading and writing it. */
export async function winBackSpace(least = LEAST) {
  const sql = getSql();
  const tables = await sql<{ name: string; bytes: number }[]>`
    select format('%I.%I',n.nspname,c.relname) as name, pg_relation_size(c.oid)::float8 as bytes
    from pg_class c join pg_namespace n on n.oid=c.relnamespace
      cross join lateral (select sum((1-w.null_frac)*w.avg_width)+28 as row from pg_stats w where w.schemaname=n.nspname and w.tablename=c.relname) wide
    where n.nspname='public' and c.relkind='r' and c.reltuples>=0 and c.relreplident='d' and current_setting('server_version_num')::int>=190000
      and exists(select 1 from pg_index i where i.indrelid=c.oid and i.indisprimary)
      and pg_relation_size(c.oid)>${least} and c.reltuples*wide.row<${FULL}*pg_relation_size(c.oid)
    order by pg_relation_size(c.oid)-c.reltuples*wide.row desc`;
  const table = tables.find(({ name, bytes }) => bytes > 2 * (packed.get(name) ?? 0));
  if (!table) return null;
  // Remembered before it is tried too, so one that cannot be packed is not tried again until it has grown.
  packed.set(table.name, table.bytes);
  const own = await sql.reserve();
  try {
    // It only needs the table to itself for a moment at the end. Whoever holds it longer than this goes first.
    await own`set lock_timeout='5s'`;
    await own`set statement_timeout=0`;
    await own.unsafe(`repack (concurrently) ${table.name}`);
    const [{ bytes }] = await own<{ bytes: number }[]>`select pg_relation_size(${table.name}::regclass)::float8 as bytes`;
    packed.set(table.name, bytes);
    return { table: table.name, bytes: table.bytes - bytes };
  } finally {
    await own`reset all`.catch(() => {});
    own.release();
  }
}
