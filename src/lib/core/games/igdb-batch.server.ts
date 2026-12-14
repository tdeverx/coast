import { and, eq, inArray, sql, type SQL } from 'drizzle-orm';
import type { IgdbGame } from '../../providers/igdb/adapter.server';
import { getDb } from '../../server/db';
import { games, gameExternalIds, gameVariants, workFeatures } from '../../server/db/schema';
import { linkGameVariant } from './groups.server';

type Identity = { provider: string; externalId: string };
const key = (id: Identity) => `game:${id.provider}:${id.externalId}`;
const retryIndividually = new Error('Reconcile game identities individually');

// A failed logos read still returns the base gallery for new titles. Keep a
// previously complete gallery intact until the optional resource recovers.
export function mergedIgdbFacts(incoming: SQL) {
  return sql`games.catalogue_facts || case
    when ${incoming}->'detailsIncomplete' ? 'logos' and games.catalogue_facts ? 'gallery'
    then ${incoming} - 'gallery' else ${incoming} end`;
}

/**
 * One bounded provider page. Keep the ordinary per-game conflict path for
 * competing aliases, inconsistent parents and disputed graph edges. A failed
 * graph edit rolls back this whole batch before the caller retries each root.
 */
export async function importIgdbMatches(matches: IgdbGame[]): Promise<boolean> {
  if (!matches.length) return true;
  const roots = new Set(matches.map(item => item.externalId));
  if (roots.size !== matches.length) return false;
  const entries = new Map<string, IgdbGame>();
  for (const game of matches) {
    if (game.parent) {
      const previous = entries.get(game.parent.externalId);
      if (roots.has(game.parent.externalId) ||
        previous && JSON.stringify(previous) !== JSON.stringify(game.parent)) return false;
      entries.set(game.parent.externalId, game.parent);
    }
    entries.set(game.externalId, game);
  }
  const aliases = new Map<string, Identity & { root: string }>();
  for (const game of entries.values()) {
    for (const {provider, externalId} of [game, ...game.identities]) {
      const id = key({provider, externalId});
      const previous = aliases.get(id);
      if (previous && previous.root !== game.externalId) return false;
      aliases.set(id, {provider, externalId, root: game.externalId});
    }
  }
  try {
    return await getDb().transaction(async tx => {
      await tx.execute(sql`select pg_advisory_xact_lock(73001621)`);
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(k,0))
        from jsonb_array_elements_text(${JSON.stringify([...aliases.keys()].sort())}::jsonb)
          with ordinality as locks(k,n) order by n`);
      // Take the snapshot after all identity locks have been acquired.
      const known = await tx.execute<{provider:string;external_id:string;game_id:string}>(sql`
        select e.provider,e.external_id,e.game_id from game_external_ids e
        join jsonb_to_recordset(${JSON.stringify([...aliases.values()])}::jsonb)
          as a(provider text,"externalId" text)
          on e.provider=a.provider and e.external_id=a."externalId"`);
      const ids = new Map<string,string>();
      for (const row of known) {
        const id = key({provider:row.provider, externalId:row.external_id});
        const root = aliases.get(id)!.root;
        if (ids.has(root) && ids.get(root) !== row.game_id) return false;
        ids.set(root, row.game_id);
        aliases.delete(id);
      }
      if (new Set(ids.values()).size !== ids.size) return false;
      const rows = [...entries.values()].map(item => {
        const id = ids.get(item.externalId) ?? crypto.randomUUID();
        ids.set(item.externalId, id);
        const {title,posterPath,backdropPath,overview,releaseDate,catalogueFacts,
          platforms,genres,developers,publishers} = item;
        return {id,title,posterPath,backdropPath,overview,releaseDate,catalogueFacts:catalogueFacts ?? {},
          platforms,genres,developers,publishers};
      });
      const merged = mergedIgdbFacts(sql`excluded.catalogue_facts`);
      await tx.insert(games).values(rows).onConflictDoUpdate({
        target: games.id,
        set: {
          title:sql`excluded.title`, posterPath:sql`excluded.poster_path`, backdropPath:sql`excluded.backdrop_path`,
          overview:sql`excluded.overview`, releaseDate:sql`excluded.release_date`, catalogueFacts:merged,
          platforms:sql`excluded.platforms`, genres:sql`excluded.genres`, developers:sql`excluded.developers`,
          publishers:sql`excluded.publishers`, updatedAt:new Date(),
        },
        setWhere:sql`(games.title,games.poster_path,games.backdrop_path,games.overview,games.release_date,
            games.platforms,games.genres,games.developers,games.publishers,games.catalogue_facts)
          is distinct from (excluded.title,excluded.poster_path,excluded.backdrop_path,excluded.overview,
            excluded.release_date,excluded.platforms,excluded.genres,excluded.developers,excluded.publishers,${merged})`,
      });
      if (aliases.size) {
        const inserted = await tx.insert(gameExternalIds).values(
          [...aliases.values()].map(({root,...alias}) => ({gameId:ids.get(root)!,...alias}))
        ).onConflictDoNothing().returning({id:gameExternalIds.gameId});
        if (inserted.length !== aliases.size) throw retryIndividually;
      }
      await tx.insert(workFeatures).values([...entries.values()].map(item => ({
        workId:ids.get(item.externalId)!, provider:item.provider, features:item.tasteFeatures,
      }))).onConflictDoUpdate({
        target:[workFeatures.workId,workFeatures.provider],
        set:{features:sql`excluded.features`, updatedAt:new Date()},
        setWhere:sql`${workFeatures.features} is distinct from excluded.features`,
      });
      const ungrouped: string[] = [];
      for (const game of matches) {
        const id = ids.get(game.externalId)!;
        if (!game.parent || !game.relationship) ungrouped.push(id);
        else if (!await linkGameVariant(tx,id,ids.get(game.parent.externalId)!,game.relationship,game.provider))
          throw retryIndividually;
      }
      if (ungrouped.length) await tx.delete(gameVariants).where(and(
        inArray(gameVariants.gameId,ungrouped),eq(gameVariants.provider,'igdb'),sql`${gameVariants.kind} is null`));
      return true;
    });
  } catch (error) {
    if (error === retryIndividually) return false;
    throw error;
  }
}
