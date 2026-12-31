// Facts that became a list, as versions before 11 December 2026 left them: how they grew, how 0178 makes them whole, and that they stay so.
import { afterAll, expect, spyOn, test } from 'bun:test';
import { sql } from 'drizzle-orm';
import { closeDb, getDb, getSql } from '../src/lib/server/db';
import { gameExternalIds, games, providerInstances } from '../src/lib/server/db/schema';
import * as igdb from '../src/lib/providers/igdb/service.server';
import { refreshGameInsightsBatch } from '../src/lib/games/insights.server';

const run = process.env.COAST_DB_TEST === '1' ? test : test.skip;
afterAll(async () => { if (process.env.COAST_DB_TEST === '1') await closeDb(); });
const [heals, forGames, forReading] = (await Bun.file(new URL('../drizzle/0178_facts_are_objects.sql', import.meta.url)).text()).split('--> statement-breakpoint');
const unguarded = () => getSql().unsafe('alter table games drop constraint games_catalogue_facts_object; alter table reading_works drop constraint reading_works_catalogue_facts_object');
const migrate = () => getSql().begin(async (tx) => { for (const part of [heals!, forGames!, forReading!]) await tx.unsafe(part); });
const factsOf = async (id: string) => (await getDb().execute<{ facts: unknown }>(sql`select catalogue_facts as facts from games where id = ${id}::uuid`))[0]!.facts as Record<string, any>;

run('a list of facts grows with every refresh, and is whole and at rest after the migration', async () => {
  const db = getDb();
  const [instance] = await db.insert(providerInstances).values({ provider: 'igdb', name: 'Lists', baseUrl: 'https://igdb.fixture.invalid', credentials: 'fixture' }).returning();
  const [game] = await db.insert(games).values({ title: 'Listed' }).returning(), [fine] = await db.insert(games).values({ title: 'Fine', catalogueFacts: { status: 'Released' } }).returning();
  await db.insert(gameExternalIds).values({ gameId: game!.id, provider: 'igdb', externalId: '7001' });
  await unguarded();
  // How the old statement arrived: bound to a prepared one, the text was a JSON string and not the object it spells.
  const older = new Bun.SQL(process.env.DATABASE_URL!, { max: 1, prepare: true });
  try { await older`update games set catalogue_facts = catalogue_facts || ${JSON.stringify({ gameType: 'Main Game', status: 'Alpha', gallery: [{ label: 'Whole' }], artwork: { logo: 'https://fixture.invalid/logo.png' } })}::jsonb where id = ${game!.id}`; }
  finally { await older.close(); }
  expect(await factsOf(game!.id)).toEqual([{}, expect.any(String)]);

  let asked = 0;
  const reads = spyOn(igdb, 'igdbEnrichmentBatch').mockImplementation(async (_instance, ids) => { asked++; return new Map(ids.map((id) => [id, { checkedAt: new Date().toISOString(), slug: `round-${asked}`, incomplete: [] }])) as never; });
  const refresh = () => refreshGameInsightsBatch(instance!.id, ['7001'], new AbortController().signal, () => {});
  try {
    for (let i = 0; i < 3; i++) await refresh();
    expect(asked).toBe(3);
    expect(await factsOf(game!.id)).toHaveLength(8);
    // Later details, without their logos, and a picture list opened without finding one.
    for (const part of [{ status: 'Released', detailsIncomplete: ['logos'], gallery: [{ label: 'Without logos' }] }, { artwork: {} }]) await db.execute(sql`update games set catalogue_facts = catalogue_facts || ${part}::jsonb where id = ${game!.id}`);
    await db.execute(sql`insert into works(id, category, kind) values('00000000-0000-4000-8000-000000000178', 'comic', 'comic')`);
    await db.execute(sql`insert into reading_works(id, provider, external_id, kind, title, source_url, catalogue_facts)
      values('00000000-0000-4000-8000-000000000178', 'comic-vine', '178', 'comic', 'Listed', 'https://fixture.invalid', '["not facts", {"comicVine": {"credits": []}}]')`);

    await migrate();
    expect(await factsOf(game!.id)).toEqual({ gameType: 'Main Game', status: 'Released', gallery: [{ label: 'Whole' }], artwork: { logo: 'https://fixture.invalid/logo.png' }, detailsIncomplete: ['logos'], enrichment: { checkedAt: expect.any(String), slug: 'round-3', incomplete: [] } });
    expect(await factsOf(fine!.id)).toEqual({ status: 'Released' });
    expect((await db.execute(sql`select catalogue_facts as facts from reading_works where external_id = '178'`))[0]!.facts).toEqual({ comicVine: { credits: [] } });
    await refresh();
    expect(asked).toBe(3);
  } finally { reads.mockRestore(); }

  // Whoever writes them, facts can't become a list again.
  await expect(db.execute(sql`update games set catalogue_facts = catalogue_facts || '"text"'::jsonb where id = ${game!.id}`).then(() => 'written', () => 'refused')).resolves.toBe('refused');
  expect((await factsOf(game!.id)).status).toBe('Released');
});
