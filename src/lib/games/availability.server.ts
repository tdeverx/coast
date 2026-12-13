import { sql } from 'drizzle-orm';
/** Ownership access; this is deliberately not installation or launchability evidence. */
export function ownedGameAvailable(userId:string,alias:'games'|'g'|'m'='games',grouped=true) {
  // Build the viewer's owned set independently of the outer catalogue row.
  // Version details still require ownership of the exact game.
  const game = sql.identifier(alias);
  const target = grouped ? sql`coalesce(${game}.group_root_id, ${game}.id)` : sql`${game}.id`;
  return sql<boolean>`${target} in (
    select ${grouped ? sql`coalesce(member.group_root_id, member.id)` : sql`a.media_id`}
    from availability a
    ${grouped ? sql`join games member on member.id=a.media_id` : sql``}
    join provider_connections c on c.id=a.connection_id
    join provider_instances i on i.id=c.instance_id
    where a.user_id=${userId} and a.state='available' and a.source_id='steam-owned'
      and c.user_id=${userId} and c.status='connected' and i.provider='steam' and i.enabled)`;
}
