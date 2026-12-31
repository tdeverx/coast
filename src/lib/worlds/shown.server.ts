import { eq, sql, type SQL } from 'drizzle-orm';
import * as v from 'valibot';
import { requireArea, type SessionUser } from '#lib/server/auth/index.js';
import { getDb } from '#lib/server/db/index.js';
import * as s from '#lib/server/db/schema.js';
import { AppError } from '#lib/server/security/errors.js';
import { titleMedia } from './match.server';
import type { WorldChoice } from './model';

/** What an admin said about each world by its id. One nobody said anything about is shown once there is something of it to play. */
const shownKey = 'worlds.shown';
/** Turned on or off by an admin, or null. */
export const chosen = (id: SQL) => sql`(select (o.value->>${id})::boolean from system_settings o where o.key=${shownKey})`;
/** Each title of a world that anyone here can play, with one season of a show counting for the show. */
export const playable = sql`with matched as materialized (select t.id, ${titleMedia(sql`t`)} as media_id from universe_titles t)
  select distinct e.universe_id, e.title_id from universe_entries e join matched m on m.id=e.title_id
  where exists(select 1 from availability a where a.media_id=m.media_id and a.state='available')
    or exists(select 1 from show_episodes p join availability a on a.media_id=p.media_id and a.state='available' where p.show_id=m.media_id)`;

/** All of them, those the library has most of first. */
export async function everyWorld(actor: SessionUser): Promise<WorldChoice[]> {
  await requireArea(actor, 'services', 'view');
  return Array.from(await getDb().execute<WorldChoice>(sql`
    with played as (select p.universe_id, count(*)::int as have from (${playable}) p group by p.universe_id),
    inside as (select e.universe_id, count(distinct e.title_id)::int as titles, (count(distinct e.title_id) filter(where t.id is null))::int as waits
      from universe_entries e left join universe_titles t on t.id=e.title_id group by e.universe_id)
    select u.id, u.name, coalesce(i.titles,0) as titles, coalesce(p.have,0) as have, coalesce(i.waits,0) as waits, coalesce(${chosen(sql`u.id`)}, p.have is not null) as on
    from universes u left join inside i on i.universe_id=u.id left join played p on p.universe_id=u.id order by have desc, u.name, u.id`), ({ id, name, titles, have, waits, on }) => ({ id, name, titles, have, waits, on }));
}
/** Shows a world to everyone, or to nobody. */
export async function showWorld(actor: SessionUser, id: string, body: unknown) {
  await requireArea(actor, 'services');
  const { on } = v.parse(v.strictObject({ on: v.boolean() }), body), db = getDb();
  const [world] = await db.select({ id: s.worlds.id }).from(s.worlds).where(eq(s.worlds.id, id)).orderBy(s.worlds.id).limit(1);
  if (!world) throw new AppError(404, 'This world was not found.');
  // Added to what is there in one step, so two switches at once don't undo each other.
  await db.insert(s.systemSettings).values({ key: shownKey, value: { [id]: on } }).onConflictDoUpdate({ target: s.systemSettings.key, set: { value: sql`${s.systemSettings.value} || excluded.value`, updatedAt: new Date() } });
  if (on) await (await import('#lib/server/automations/rounds.server.js')).roundSoon('worlds');
  return { id, on };
}
