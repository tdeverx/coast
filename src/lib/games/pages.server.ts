import { topicsFor } from '#lib/catalogue/topics.server.js';
import { sql } from 'drizzle-orm';
import { workCards } from '#lib/collection/query.server.js';
import { gameDetails } from '#lib/core/games/service.server.js';
import { getDb } from '#lib/server/db/index.js';
import { withReadCancellation } from '#lib/server/db/read-cancellation.js';
import type { MediaCardPresentation } from '#lib/ui/types.js';
import { ownedGameAvailable } from './availability.server';
import { storedGameCredits } from './credits.server';
import { achievementScope } from './insights.server';
import { lengthsOf, type GameAnswer } from './pages';
import { gameCard, gameFacts } from './presentation';

/** by hand: more than any game on a page needs, and how many stand in a row */
const MOST = 1000, ROW = 20;
type Won = { id: string; name: string; description: string; icon: string | null; locked_icon: string | null; hidden: boolean; unlocked: boolean; unlocked_at: Date | string | null };

export async function gamePage(userId: string, id: string, signal?: AbortSignal): Promise<GameAnswer> {
  const item = await gameDetails(userId, id), root = item.groupId;
  return withReadCancellation(signal, async () => {
    const db = getDb(), genres = sql`${`{${item.genres.map((name) => JSON.stringify(name)).join(',')}}`}::text[]`;
    const [topics, played, each, credits, won, like] = await Promise.all([
      topicsFor([root]),
      // A day has more than one session now and then. What the account counted has the longer total, but no days.
      db.execute<{ minutes: number; days: number; longest: number | null; last: Date | string | null; finished: boolean }>(sql`with mine as (select p.id,p.status from game_playthroughs p where p.user_id=${userId} and coast_game_root(p.game_id)=${root}::uuid),
          days as (select (s.played_at at time zone 'UTC')::date as day,sum(s.minutes_played)::int as minutes,max(s.played_at) as last from game_sessions s join mine on mine.id=s.playthrough_id group by 1),
          account as (select sum(a.minutes_played)::int as minutes,max(a.last_played_at) as last from game_account_state a join provider_connections c on c.sync_account_id=a.account_id join provider_instances i on i.id=c.instance_id
            where c.user_id=${userId} and c.status='connected' and i.enabled and coast_game_root(a.game_id)=${root}::uuid)
        select greatest(coalesce((select sum(minutes)::int from days),0),coalesce((select minutes from account),0)) as minutes,(select count(*)::int from days) as days,(select max(minutes) from days) as longest,
          greatest((select max(last) from days),(select last from account)) as last,exists(select 1 from mine where status='completed') as finished`),
      // In which of its versions that was, the same way.
      db.execute<{ id: string; minutes: number }>(sql`select id,greatest(coalesce(sum(played),0),coalesce(sum(counted),0))::int as minutes from (
          select p.game_id as id,s.minutes_played as played,null::int as counted from game_playthroughs p join game_sessions s on s.playthrough_id=p.id where p.user_id=${userId} and coast_game_root(p.game_id)=${root}::uuid
          union all select a.game_id,null,a.minutes_played from game_account_state a join provider_connections c on c.sync_account_id=a.account_id join provider_instances i on i.id=c.instance_id
            where c.user_id=${userId} and c.status='connected' and i.enabled and coast_game_root(a.game_id)=${root}::uuid) one group by id`),
      storedGameCredits([...new Set([root, item.selectedVersionId])]),
      db.execute<Won>(sql`${achievementScope(userId, item.selectedVersionId)} select distinct on (g.id) g.id,g.name,g.description,g.icon,g.locked_icon,g.hidden,g.unlocked,g.unlocked_at from effective g order by g.id,g.unlocked desc,g.unlocked_at nulls last limit ${MOST}`),
      db.execute<{ id: string }>(sql`select g.id from games g where g.group_root_id is null and g.id<>${root} and g.genres && ${genres} and ${ownedGameAvailable(userId, 'g')}
        order by (select count(*) from unnest(g.genres) one where one=any(${genres})) desc,exists(select 1 from game_playthroughs p where p.user_id=${userId} and coast_game_root(p.game_id)=g.id and p.status='completed'),g.title,g.id limit ${ROW}`),
    ]);
    const [time] = Array.from(played), steam = item.steam.some(({ owned }) => owned) ? item.identities.find(({ provider }) => provider === 'steam')?.externalId : undefined, day = (at: Date | string | null | undefined) => (at ? new Date(at).toISOString() : undefined);
    const lengths = lengthsOf(item.catalogueFacts?.timeToBeat);
    const spent = new Map(Array.from(each, (row) => [row.id as string, row.minutes as number]));
    const prizes = Array.from(won, (row) => row as Won).map((one) => {
      const secret = one.hidden && !one.unlocked;
      return { id: one.id, name: secret ? 'A secret one' : one.name, line: secret ? undefined : one.description || undefined, done: one.unlocked, at: day(one.unlocked_at), icon: (one.unlocked ? one.icon : one.locked_icon) ?? undefined };
    }).sort((one, other) => Number(other.done) - Number(one.done) || (other.at ?? '').localeCompare(one.at ?? '') || one.name.localeCompare(other.name) || one.id.localeCompare(other.id));
    return {
      id: root, name: item.title, card: gameCard(item), story: item.overview ?? undefined, year: item.releaseDate ? Number(item.releaseDate.slice(0, 4)) : undefined, by: item.developers, genres: topics.get(root)?.names ?? [],
      facts: gameFacts(item).flatMap(({ label, value }) => (value ? [{ label, value: String(value) }] : [])), takes: lengths.extras ?? lengths.story, lengths,
      minutes: time?.minutes ?? 0, days: time?.days ?? 0, longest: time?.longest ?? undefined, last: day(time?.last), finished: !!time?.finished,
      opens: steam && /^\d+$/.test(steam) ? { name: 'Steam', href: `steam://run/${steam}` } : undefined, prizes,
      cast: credits.map(({ id, title, captionSubtitle, poster, person }) => ({ id, name: title, line: captionSubtitle, art: poster, person })),
      versions: item.versions.map(({ id, title, catalogueFacts, platforms, available }) => ({ id, name: catalogueFacts?.editionTitle ?? title, platforms, here: available, minutes: spent.get(id) ?? 0 })).sort((one, other) => Number(other.id === root) - Number(one.id === root)),
      alike: (await workCards(userId, userId, Array.from(like, (row) => row.id as string))) as MediaCardPresentation[],
    };
  });
}
