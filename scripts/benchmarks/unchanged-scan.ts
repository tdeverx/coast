/** How long a scan takes when nothing changed, and how much it writes, against a made-up Jellyfin with a made-up library.
 * With REAL it asks a real Jellyfin instead (`REAL='http://localhost:8096 <token> <user id>'`), a throwaway one whose titles all have a TMDB id.
 * DATABASE_URL has to name an empty, migrated database whose name starts with coast_scan_. */
import { appendFileSync } from 'node:fs';
import { eq } from 'drizzle-orm';
import { closeDb, getDb, getSql } from '../../src/lib/server/db';
import * as s from '../../src/lib/server/db/schema';
import { JellyfinAdapter } from '../../src/lib/providers/jellyfin/adapter.server';
import { scanJellyfinLibrary, syncJellyfinUser, type JellyfinSyncContext } from '../../src/lib/sync/jellyfin.server';

if (!/^\/coast_scan_/.test(new URL(process.env.DATABASE_URL ?? 'http://x').pathname)) throw Error('Needs a database of its own, named coast_scan_…');
const movies = Number(process.env.MOVIES ?? 600), shows = Number(process.env.SHOWS ?? 120), seasons = 4, each = 15, songs = Number(process.env.SONGS ?? 0);
const sql = getSql(), db = getDb(), [real, token, viewer] = (process.env.REAL ?? '').split(' '), external = viewer ?? 'a'.repeat(32), folder = 'f'.repeat(32);
const hex = (kind: number, n: number) => `${kind}`.padStart(8, '0') + `${n}`.padStart(24, '0');
/** The test files carry no ids of their own, so every title gets one. */
const tagged = (item: { Id: string; ProviderIds?: Record<string, string> }) => ({ ...item, ProviderIds: { Tmdb: `${parseInt(item.Id.slice(0, 10), 16) % 1e9}`, ...item.ProviderIds } });
const ask = async (path: string, init: RequestInit = {}) => (await fetch(real + path, { ...init, headers: { ...init.headers, Authorization: `MediaBrowser Token="${token}"` } })).text();
const server: string = real ? JSON.parse(await ask('/System/Info/Public')).Id : 'd'.repeat(32);
type Item = Record<string, unknown> & { Id: string; Type: string };
const items: Item[] = [], played = new Set<string>();
const text = 'A long description of what happens, as most titles have one. '.repeat(6);
const common = (Id: string, Name: string, tmdb: string) => ({ Id, Etag: Id, Name, SortName: Name, Overview: text, Genres: ['Drama', 'Comedy'], LocationType: 'FileSystem', DateCreated: '2025-01-01T00:00:00Z',
  PremiereDate: '2020-02-03T00:00:00Z', ProviderIds: { Tmdb: tmdb, Imdb: `tt${tmdb}`, Tvdb: tmdb }, ImageTags: { Primary: 'b'.repeat(32) }, BackdropImageTags: ['c'.repeat(32)], ParentId: folder, Tags: [], Chapters: [], ProductionYear: 2020, CommunityRating: 7.1 });
const file = (Id: string) => ({ RunTimeTicks: 27e9, MediaSources: [{ Id, Name: 'Original', Container: 'mkv', Bitrate: 8_000_000, RunTimeTicks: 27e9, SupportsDirectPlay: true, SupportsTranscoding: true, MediaStreams: [
  { Index: 0, Type: 'Video', Codec: 'hevc', Width: 1920, Height: 1080, IsExternal: false }, { Index: 1, Type: 'Audio', Codec: 'eac3', Language: 'eng', IsExternal: false }, { Index: 2, Type: 'Subtitle', Codec: 'srt', Language: 'eng', IsExternal: false }] }] });
if (real) items.push(...JSON.parse(await ask(`/Items?${new URLSearchParams({ userId: external, recursive: 'true', includeItemTypes: 'Movie,Series,Season,Episode', fields: 'ProviderIds' })}`)).Items.map(tagged));
else for (let n = 1; n <= movies; n++) items.push({ ...common(hex(1, n), `Movie ${n}`, `${1e6 + n}`), ...file(hex(1, n)), Type: 'Movie' });
if (!real) for (let n = 1; n <= shows; n++) {
  const show = hex(2, n);
  items.push({ ...common(show, `Show ${n}`, `${2e6 + n}`), Type: 'Series', RecursiveItemCount: seasons * each });
  for (let a = 1; a <= seasons; a++) {
    const season = hex(3, n * 100 + a);
    items.push({ ...common(season, `Season ${a}`, `${3e6 + n * 100 + a}`), Type: 'Season', SeriesId: show, IndexNumber: a, ParentId: show, RecursiveItemCount: each });
    for (let b = 1; b <= each; b++) { const id = hex(4, n * 10000 + a * 100 + b); items.push({ ...common(id, `Episode ${n} ${a} ${b}`, `${4e6 + n * 10000 + a * 100 + b}`), ...file(id), Type: 'Episode', SeriesId: show, SeasonId: season, ParentId: season, ParentIndexNumber: a, IndexNumber: b }); }
  }
}
items.sort((a, b) => `${a.SortName}`.localeCompare(`${b.SortName}`) || a.Id.localeCompare(b.Id));
items.forEach((item, n) => { if (n % 2 && ['Movie', 'Episode'].includes(item.Type)) played.add(item.Id); });
const songItems = Array.from({ length: songs }, (_, n) => ({ Id: hex(6, n + 1), Name: `Song ${n + 1}`, Type: 'Audio', AlbumId: hex(5, Math.floor(n / 12) + 1), Album: `Album ${Math.floor(n / 12) + 1}`, IndexNumber: n % 12 + 1, RunTimeTicks: 2e9, Artists: ['Someone'], ArtistItems: [{ Id: hex(7, n % 40 + 1), Name: `Artist ${n % 40 + 1}` }], AlbumArtists: [{ Id: hex(7, n % 40 + 1), Name: `Artist ${n % 40 + 1}` }], ProviderIds: {}, Genres: ['Pop'], ImageTags: {}, UserData: { Played: false, PlayCount: 0, IsFavorite: false, PlaybackPositionTicks: 0 } }));
const albumItems = Array.from({ length: Math.ceil(songs / 12) }, (_, n) => ({ Id: hex(5, n + 1), Name: `Album ${n + 1}`, Type: 'MusicAlbum', AlbumArtists: [{ Id: hex(7, n * 12 % 40 + 1), Name: `Artist ${n * 12 % 40 + 1}` }], ArtistItems: [], ProviderIds: {}, Genres: ['Pop'], ImageTags: {}, UserData: { Played: false, PlayCount: 0, IsFavorite: false, PlaybackPositionTicks: 0 } }));
const data = (id: string) => ({ Played: played.has(id), PlayCount: Number(played.has(id)), IsFavorite: false, PlaybackPositionTicks: 0, ...(played.has(id) && { LastPlayedDate: '2026-10-06T20:00:00Z' }) });
let calls = 0, bytes = 0, waited = 0;
const adapter = new JellyfinAdapter(async (path, init) => {
  const at = performance.now();
  if (real) { const body = await ask(path, init); calls++; bytes += body.length; waited += performance.now() - at; const reply = JSON.parse(body); return Array.isArray(reply.Items) ? { ...reply, Items: reply.Items.map(tagged) } : reply; }
  const url = new URL(path, 'https://made.up'), q = url.searchParams;
  const reply = (() => {
    if (url.pathname === '/System/Info/Public') return { Id: server, ServerName: 'Made up', ProductName: 'Jellyfin Server', Version: '12.4.0' };
    if (url.pathname === '/Users/Me') return { Id: external, ServerId: server, Policy: { IsDisabled: false, EnableMediaPlayback: true, EnableRemoteAccess: true, EnableAllDevices: true, EnableAllFolders: true, EnabledFolders: [], BlockedMediaFolders: [], BlockedTags: [], AllowedTags: [], BlockUnratedItems: [], AccessSchedules: [] } };
    if (url.pathname === '/UserViews/GroupingOptions') return [{ Id: folder, Name: 'All' }];
    if (url.pathname === '/Items') {
      const types = q.get('includeItemTypes') ?? '', from = Number(q.get('startIndex') ?? 0), limit = Number(q.get('limit') ?? 100);
      if (q.has('ids')) { const ids = new Set(q.get('ids')!.split(',')), found = items.filter(item => ids.has(item.Id)); return { Items: found.map(item => ({ ...item, UserData: data(item.Id) })), TotalRecordCount: found.length, StartIndex: 0 }; }
      const all: Record<string, unknown>[] = types.includes('MusicAlbum') ? albumItems : types.includes('Audio') ? songItems : types.includes('Movie') ? items : [];
      const since = q.get('minDateLastSaved'), of = since ? all.slice(0, 0) : all, user = q.get('enableUserData') !== 'false', fields = q.get('fields') ?? '';
      return { Items: of.slice(from, from + limit).map(({ Overview, MediaSources, Genres, ...item }) => ({ ...item, ...(fields.includes('Overview') && { Overview }), ...(fields.includes('Genres') && { Genres }), ...(fields.includes('MediaSources') && MediaSources ? { MediaSources } : {}), ...(user && all === items && { UserData: data(`${item.Id}`) }) })), TotalRecordCount: of.length, StartIndex: from };
    }
    const one = items.find(({ Id }) => Id === /^\/Users\/\w+\/Items\/(\w+)$/.exec(url.pathname)?.[1]);
    if (one) return { ...one, UserData: data(one.Id) };
    throw Error(`Not made up: ${path}`);
  })();
  const body = JSON.stringify(reply);
  calls++; bytes += body.length; waited += performance.now() - at;
  return JSON.parse(body);
}, 'bench', 'made-up');

async function seed() {
  await db.insert(s.systemSettings).values({ key: 'coast', value: { experimentalMusic: songs > 0, experimentalBooks: false, experimentalComics: false } }).onConflictDoNothing();
  const rows = items.map(item => ({ id: crypto.randomUUID(), jf: item.Id, kind: ({ Movie: 'movie', Series: 'show', Season: 'season', Episode: 'episode' } as Record<string, string>)[item.Type], title: `${item.Name}`, show: item.SeriesId ?? null, season: item.SeasonId ?? null, a: item.ParentIndexNumber ?? item.IndexNumber ?? 0, b: item.IndexNumber ?? 0, tmdb: (item.ProviderIds as { Tmdb: string }).Tmdb }));
  const at = new Map(rows.map(row => [row.jf, row]));
  for (const row of rows) if (row.kind === 'season') row.tmdb = `${at.get(`${row.show}`)!.tmdb}:season:${row.a}`;
  const json = JSON.stringify(rows.map(row => ({ ...row, show: row.show && at.get(`${row.show}`)!.id, season: row.season && at.get(`${row.season}`)!.id })));
  await sql`create temp table made as select * from jsonb_to_recordset(${json}::text::jsonb) r(id uuid,kind text,title text,show uuid,season uuid,a int,b int,tmdb text)`.catch(() => {});
  const from = `jsonb_to_recordset($1::text::jsonb) r(id uuid,kind text,title text,show uuid,season uuid,a int,b int,tmdb text)`;
  for (const q of [`insert into media(id,kind,title) select id,kind,title from ${from}`, `insert into movies(media_id) select id from ${from} where kind='movie'`, `insert into shows(media_id) select id from ${from} where kind='show'`,
    `insert into seasons(media_id,show_id,season_number) select id,show,a from ${from} where kind='season'`, `insert into episodes(media_id,show_id,season_id,season_number,episode_number) select id,show,season,a,b from ${from} where kind='episode'`,
    `insert into external_ids(media_id,provider,external_id,media_kind) select id,'tmdb',tmdb,kind from ${from}`, `insert into metadata_snapshots(media_id,provider,title,raw) select id,'tmdb',title,jsonb_build_object('externalId',tmdb) from ${from}`]) await sql.unsafe(q, [json]);
  const [user] = await db.insert(s.users).values({ username: 'bench', role: 'admin' }).returning();
  const [instance] = await db.insert(s.providerInstances).values({ provider: 'jellyfin', name: 'bench', baseUrl: 'https://made.up', serverIdentity: server, settings: {} }).returning();
  await db.insert(s.providerConnections).values({ userId: user.id, instanceId: instance.id, externalUserId: external, credentials: 'made-up', settings: { importPlayback: true, reconcileTracking: true } });
}
async function context(): Promise<JellyfinSyncContext> {
  const [instance] = await db.select().from(s.providerInstances).where(eq(s.providerInstances.provider, 'jellyfin'));
  const [connection] = await db.select().from(s.providerConnections).where(eq(s.providerConnections.instanceId, instance.id));
  return { adapter, instance, connection };
}
const written = async () => { await Bun.sleep(1200); const [{ lsn }] = await sql`select pg_current_wal_lsn()::text lsn`; const rows = await sql`select relname, n_tup_ins+n_tup_upd+n_tup_del n from pg_stat_user_tables`; return { lsn, rows: new Map<string, number>(rows.map((r: { relname: string; n: string }) => [r.relname, Number(r.n)])) }; };
async function timed(name: string, run: () => Promise<unknown>) {
  const before = await written(); calls = bytes = waited = 0;
  const at = performance.now(); await run(); const ms = performance.now() - at, after = await written();
  const [{ wal }] = await sql`select pg_wal_lsn_diff(${after.lsn}::pg_lsn,${before.lsn}::pg_lsn)::bigint wal`;
  const changed = [...after.rows].map(([table, n]) => [table, n - (before.rows.get(table) ?? 0)] as const).filter(([, n]) => n > 20).sort((a, b) => b[1] - a[1]);
  const line = `${name}: ${(ms / 1000).toFixed(1)} s (Jellyfin ${(waited / 1000).toFixed(1)} s, ${calls} calls, ${(bytes / 1e6).toFixed(1)} MB), log ${(Number(wal) / 1e6).toFixed(1)} MB, rows ${changed.map(([t, n]) => `${t} ${n}`).join(', ') || 'none'}`;
  console.log(line); if (process.env.OUT) appendFileSync(process.env.OUT, `${line}\n`);
}
const [there] = await sql`select 1 from users where username='bench'`;
if (!there) await seed();
await sql.unsafe('analyze');
const { connection: { userId, id } } = await context();
console.log(`${items.length} titles, ${songs} songs, ${played.size} watched`);
if (!there) { await timed('first library', async () => scanJellyfinLibrary(userId, id, true, undefined, await context())); await timed('first history', async () => syncJellyfinUser(userId, id, undefined, await context())); await sql.unsafe('analyze'); }
for (const what of (process.env.ONLY ?? 'library,history').split(',')) for (let n = 0; n < Number(process.env.TIMES ?? 2); n++)
  await timed(`${what} again`, async () => (what === 'library' ? scanJellyfinLibrary(userId, id, true, undefined, await context()) : syncJellyfinUser(userId, id, undefined, await context())));
await closeDb();
