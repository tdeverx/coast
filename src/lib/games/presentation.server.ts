import {gamePresentationMetadata} from '#lib/core/games/service.server.js';
import { personaliseWorkCards } from '#lib/catalogue/overrides/presentation.server.js';
import { and, eq, inArray } from 'drizzle-orm';
import { getDb } from '#lib/server/db/index.js';
import { gameExternalIds, games } from '#lib/server/db/schema.js';
import { ownedGameAvailable } from './availability.server';
import { gameCard, type GameMetadata } from './presentation';

/** Resolve bounded provider cards locally; search/discovery never import per-card metadata. */
export async function providerGameCards(userId: string, items: (GameMetadata & {externalId:string;instanceId:string;parent?:GameMetadata&{externalId:string};relationship?:'edition'|'port'})[]) {
  const ids=[...new Set(items.flatMap(item=>[item.externalId,...item.relationship&&item.parent?[item.parent.externalId]:[]]))];
  const local=ids.length?await getDb().select({game:games,available:ownedGameAvailable(userId),externalId:gameExternalIds.externalId})
    .from(games).innerJoin(gameExternalIds,and(eq(gameExternalIds.gameId,games.id),eq(gameExternalIds.provider,'igdb')))
    .where(inArray(gameExternalIds.externalId,ids)):[];
  const known=new Map(local.map(row=>[row.externalId,row]));
  const presented=await gamePresentationMetadata(local.map(row=>row.game.id),local.map(row=>row.game),userId);
  const cards=items.map(item=>{const canonical=item.relationship&&item.parent?item.parent:item;const saved=known.get(canonical.externalId)??known.get(item.externalId);return saved
    ?gameCard({...saved.game,...presented.get(saved.game.id),available:saved.available})
    :gameCard({...canonical,id:`igdb:${canonical.externalId}`},`/games/igdb/${item.instanceId}/${canonical.externalId}`, false);});
  return personaliseWorkCards(userId,[...new Map(cards.map(card=>[card.id,card])).values()]);
}
