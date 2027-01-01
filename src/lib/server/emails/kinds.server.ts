// What each of the emails someone can choose tells of: how Coast finds out, and what it says once it goes out. Finding out reads what Coast keeps anyway, so
// nothing that happens has to know about emails. Saying it looks again: what was settled meanwhile isn't told any more.
import { sql, type SQL } from 'drizzle-orm';
import type { EmailKind } from '#lib/emails/model.js';
import type { AdminArea, AdminAreas } from '#lib/auth/admin-areas.js';
import { reaches } from '#lib/auth/admin-areas.js';
import { rightOf, type RightValue } from '#lib/auth/rights.js';
import { avatarForLetter } from '#lib/core/profile/avatar-letter.server.js';
import { lasts, manySays } from '#lib/planning/parties.js';
import { getDb } from '../db';
import type { Message } from '../mail/pieces';
import { causeOpenSql, notificationJobSql } from '../notifications';
import { hasPermittedMediaSource } from '../queries/media';
import { dayAt, hourAt, date, large, long, named, time, weekday } from './times';
import { knownMinutes, titlesOf } from './titles.server';
import { accountLetter, answerLetter, automationLetter, endsLetter, friendLetter, handoverLetter, joinLetter, laterLetter, nearLetter, noticeLetter, partyLetter, requestLetter, soonLetter, tipsLetter, troubleLetter, waitingLetter, worksLetter, type Who } from './words';

/** Whoever an email is for. */
export type Reader = { id: string; email: string; name: string; zone: string; admin: boolean; owner: boolean; areas: AdminAreas; since: Partial<Record<EmailKind | 'news', string>>;
  /** They use the new interface, which has pages the classic one hasn't. */
  next: boolean; at: (path: string, classic?: string) => string };
export type About =
  | { is: 'asked' | 'soon'; plan: string } | { is: 'friend'; friendship: string } | { is: 'tips' | 'later'; ids: string[] } | { is: 'near'; friend: string; show: string; episode: string; togo: number }
  | { is: 'request'; how: 'ready' | 'approved' | 'waits'; ids: string[] } | { is: 'ends'; at: string } | { is: 'answer'; ask: string } | { is: 'account' | 'automation'; note: string }
  | { is: 'handover'; profile: string } | { is: 'join'; invitation: string } | { is: 'notice'; from: string; title: string; body: string; picks: string[] }
  | { is: 'said'; title: string; body?: string; from: string; work?: string }
  | { is: 'waiting' } | { is: 'trouble'; key: string; title: string; line: string; since: string } | { is: 'works'; title: string; since: string; at: string } | { is: 'news'; every: 'week' | 'month'; day: string };
export type Found = { user: string; keys: string[]; about: About };
type Rows<T> = Promise<Iterable<T>>;
const rows = <T extends Record<string, unknown>>(query: SQL) => getDb().execute<T>(query) as unknown as Rows<T>;
const MINUTE = 60_000, HOUR = 60 * MINUTE;
/** Who a kind is asked for, and since when it is told. What is older than two days is no news, also after the mail server was away. */
const of = (readers: Reader[], kind: EmailKind) => sql`jsonb_to_recordset(${JSON.stringify(readers.map(({ id, since }) => ({ id, since: new Date(Math.max(Date.parse(since[kind]!), Date.now() - 48 * HOUR)).toISOString() })))}::jsonb) as r(id uuid,since timestamptz)`;
const unsaid = (key: SQL) => sql`not exists(select 1 from email_sends said where said.user_id=r.id and ${key}=any(said.keys))`;
const own = (user: string, on: SQL) => sql`coast_feature_enabled(${sql.raw(user)},${on})`;
const social = (id: SQL) => sql`coast_feature_enabled(${id},'social')`;
const grouped = <T extends { user: string }>(all: Iterable<T>, by: (one: T) => string = (one) => one.user) => [...Map.groupBy(all, by).values()];
/** The name and the picture of someone, as far as whoever reads it may see. */
async function who(id: string, viewer: string, faced = true): Promise<Who | undefined> {
  const [one] = await rows<{ name: string; avatar: string | null }>(sql`select case when seen then coalesce(nullif(settings#>>'{profile,displayName}',''),username) else username end as name,case when seen then settings#>>'{profile,avatar}' end as avatar
    from (select u.*,social_visible(u.id,${viewer}::uuid,'details') as seen from users u where u.id=${id}::uuid and not u.disabled) u`);
  return one && { name: one.name, face: faced ? await avatarForLetter(id, one.avatar) : undefined };
}
export const ownerName = async () => (await rows<{ name: string }>(sql`select coalesce(nullif(settings#>>'{profile,displayName}',''),username) as name from users where owner limit 1`) as { name: string }[])[0]?.name;
/** Once a day, from this hour on. by hand: after work for what there is to watch, in the morning for what there is to do */
export const daily: Partial<Record<EmailKind, number>> = { tips: 17, later: 17, waiting: 8 };
export const mayHave = (reader: Reader, kind: EmailKind) => (kind !== 'waiting' && kind !== 'trouble' ? true : reader.admin && (reader.owner || (kind === 'waiting' ? (['requests', 'people'] as AdminArea[]) : (['server', 'services'] as AdminArea[])).some((area) => reaches(reader.areas[area], 'view'))));
const seesArea = (reader: Reader, area: AdminArea) => reader.owner || reaches(reader.areas[area], 'view');

/** A party that is planned, for someone who is in it. */
async function partyOf(plan: string, reader: Reader) {
  const [party] = [...await rows<{ host: string; name: string | null; titles: string[]; pause: number; slots: string[]; startsAt: string; look: string | null; answer: string | null }>(sql`select p.user_id as host,p.name,p.titles,p.pause,p.slots,p.starts_at as "startsAt",p.look,g.answer
    from media_plans p left join media_plan_guests g on g.plan_id=p.id and g.user_id=${reader.id}::uuid where p.id=${plan}::uuid and p.state='scheduled' and p.titles<>'[]'::jsonb and (p.user_id=${reader.id}::uuid or g.user_id is not null)`)];
  if (!party) return undefined;
  const [titles, guests] = [await titlesOf(reader, party.titles, [], ['top', 'ticket'], true), [...await rows<{ name: string; answer: string }>(sql`select u.username as name,g.answer from media_plan_guests g join users u on u.id=g.user_id where g.plan_id=${plan}::uuid and g.user_id<>${reader.id}::uuid and not u.disabled order by g.created_at,u.username`)]];
  const [first] = titles;
  // It's all or nothing: without the first title there is nothing to come for.
  if (!first) return undefined;
  return { ...party, at: new Date(party.startsAt), guests, look: first.title, name: party.name ?? first.title.name, on: party.name ? (titles.length > 1 ? manySays(titles.map(({ item }) => item)) : first.title.name) : titles.length > 1 ? `And ${titles.length - 1} more` : undefined, long: long(lasts(titles.map(({ item }) => item), party.pause)) };
}
/** What still needs an admin, by the note there is of it. */
export const openTrouble = () => rows<{ key: string; title: string; body: string | null; at: string }>(sql`
  select 'note:'||n.source_key as key,min(n.title) as title,min(n.body) as body,min(n.created_at)::text as at from notifications n join users u on u.id=n.user_id and u.role='admin'
    where n.kind='external-action' and (n.source_key like 'job-attention:%' or n.source_key like 'admin-attention:%') and n.source_key not like 'admin-attention:day:%' and n.created_at>now()-interval '14 days'
      and not exists(select 1 from outbox_actions job where job.id=${sql.raw(notificationJobSql('n'))} and job.state in ('cancelled','succeeded') and not ${sql.raw(causeOpenSql('n', 'job'))}) group by n.source_key
  union all select 'backup',case when value->>'state'='failed' then 'The backup didn’t work' else 'Something went wrong with the backup' end,null,value->>'attemptedAt'
    from system_settings where key='backup-job' and value->>'attemptedAt' is not null and (value->>'state'='failed' or value->>'state'='completed' and value->>'error' is not null)`);
/** Coast names a job that failed by its service and what it does. */
export function troubleWords(title: string, body?: string | null) {
  const [, service, job] = /^(.+?) · (.+) needs review$/.exec(title) ?? [], first = body?.split(/(?<=[.!?])\s/)[0]?.slice(0, 160);
  return service ? { title: `${service} needs you`, line: `“${job}” doesn’t work right now.` } : { title, line: first ?? 'It needs you.' };
}
/** Everything that waits for an answer of an admin, by who asks. */
async function waits(reader: Reader) {
  const all: { key: string; who: string; what: string; at: string }[] = [];
  if (seesArea(reader, 'people')) all.push(...await rows<(typeof all)[number]>(sql`select 'ask:'||a.id as key,coalesce(nullif(u.settings#>>'{profile,displayName}',''),u.username) as who,a.right as what,a.created_at::text as at from access_asks a join users u on u.id=a.user_id and not u.disabled where a.settled_at is null
    union all select 'invite:'||m.id,u.username,'invite',m.created_at::text from member_invite_requests m join users u on u.id=m.user_id and not u.disabled where m.state='pending' order by 4`));
  if (seesArea(reader, 'requests')) all.push(...await rows<(typeof all)[number]>(sql`select 'request:'||q.id as key,coalesce(nullif(u.settings#>>'{profile,displayName}',''),u.username) as who,m.title||case when q.is_4k then ', in 4K' else '' end as what,q.created_at::text as at
    from media_requests q join users u on u.id=q.user_id and not u.disabled join media m on m.id=q.media_id where q.state='pending' and not q.joined and not q.home_waits and q.user_id<>${reader.id}::uuid
      and not exists(select 1 from request_holds h where h.request_id=q.id and h.released_at is null and h.why<>'ask') order by q.created_at limit 200`));
  return all.map((one) => (one.key.startsWith('ask:') ? { ...one, what: rightOf(one.what)?.label ?? 'More access' } : one.what === 'invite' ? { ...one, what: 'An invite for someone' } : one));
}

type Kind = {
  /** What happened since, for everyone who wants it. */
  find: (readers: Reader[]) => Promise<Found[]>;
};
export const kinds: Record<EmailKind, Kind> = {
  parties: { find: async (readers) => {
    const asked = await rows<{ user: string; plan: string }>(sql`select r.id as user,p.id as plan from ${of(readers, 'parties')} join media_plan_guests g on g.user_id=r.id and g.answer='asked' and g.created_at>r.since
      join media_plans p on p.id=g.plan_id and p.state='scheduled' and p.titles<>'[]'::jsonb and p.starts_at>now() join friendships f on f.user_a=least(r.id,p.user_id) and f.user_b=greatest(r.id,p.user_id) and f.state='accepted'
      where ${own('r.id', sql`'parties'`)} and ${unsaid(sql`'asked:'||p.id`)}`);
    // Whoever said yes an hour before knows it already. The half hour is for a minute Coast wasn't there.
    const soon = await rows<{ user: string; plan: string; key: string }>(sql`select r.id as user,p.id as plan,'soon:'||p.id||':'||extract(epoch from p.starts_at)::bigint as key from ${of(readers, 'parties')} join media_plans p on p.state='scheduled' and p.titles<>'[]'::jsonb and p.slots='[]'::jsonb
        and p.starts_at>now()+interval '30 minutes' and p.starts_at<=now()+interval '60 minutes' and p.created_at<p.starts_at-interval '2 hours'
        and (p.user_id=r.id or exists(select 1 from media_plan_guests g where g.plan_id=p.id and g.user_id=r.id and g.answer='yes'))
      where ${own('r.id', sql`'parties'`)} and ${unsaid(sql`'soon:'||p.id||':'||extract(epoch from p.starts_at)::bigint`)}`);
    return [...Array.from(asked, ({ user, plan }): Found => ({ user, keys: [`asked:${plan}`], about: { is: 'asked', plan } })), ...Array.from(soon, ({ user, plan, key }): Found => ({ user, keys: [key], about: { is: 'soon', plan } }))];
  } },
  friends: { find: async (readers) => Array.from(await rows<{ user: string; id: string; key: string }>(sql`select r.id as user,f.id,'friend:'||f.id||':'||extract(epoch from f.updated_at)::bigint as key from ${of(readers, 'friends')} join friendships f on r.id in (f.user_a,f.user_b) and f.requested_by<>r.id and f.state='pending' and f.updated_at>r.since
      where ${social(sql`r.id`)} and ${unsaid(sql`'friend:'||f.id||':'||extract(epoch from f.updated_at)::bigint`)}`), ({ user, id, key }): Found => ({ user, keys: [key], about: { is: 'friend', friendship: id } })) },
  tips: { find: async (readers) => grouped(await rows<{ user: string; id: string }>(sql`select r.id as user,t.id from ${of(readers, 'tips')} join social_recommendations t on t.recipient_id=r.id and t.state='pending' and t.created_at>r.since
      where ${social(sql`r.id`)} and ${unsaid(sql`'tip:'||t.id`)} order by t.created_at`)).map((all): Found => ({ user: all[0]!.user, keys: all.map(({ id }) => `tip:${id}`), about: { is: 'tips', ids: all.map(({ id }) => id) } })) },
  near: { find: async (readers) => Array.from(await rows<{ user: string; friend: string; show: string; season: number; episode: string }>(sql`with just as (
        select distinct on (t.user_id,e.show_id) t.user_id as friend,e.show_id from tracking_events t join episodes e on e.media_id=t.media_id and not e.is_special and e.season_number>0
        where t.action='watch' and t.applied and t.merged_into is null and t.occurred_at_known and t.occurred_at>now()-interval '30 minutes' and t.created_at>now()-interval '30 minutes'),
      pairs as (select r.id as user,just.friend,just.show_id from ${of(readers, 'near')} join friendships f on f.state='accepted' and r.id in (f.user_a,f.user_b) join just on just.friend=case when f.user_a=r.id then f.user_b else f.user_a end
        where ${social(sql`r.id`)} and coast_category_enabled(r.id,'screen') and social_visible(just.friend,r.id,'progress','screen') and social_visible(just.friend,r.id,'activity','screen')
          and not exists(select 1 from tracking_state t where t.user_id=r.id and t.media_id=just.show_id and t.dropped)),
      eps as (select e.media_id,e.show_id,e.season_number,row_number() over (partition by e.show_id order by e.season_number,e.episode_number) as place from episodes e join media m on m.id=e.media_id
        where e.show_id in (select show_id from pairs) and not e.is_special and e.season_number>0 and not m.catalogue_excluded),
      places as (select p.user,p.friend,p.show_id,(select coalesce(max(eps.place),0) from tracking_state t join eps on eps.media_id=t.media_id where t.user_id=p.user and eps.show_id=p.show_id and t.watched) as mine,
        (select coalesce(max(eps.place),0) from tracking_state t join eps on eps.media_id=t.media_id where t.user_id=p.friend and eps.show_id=p.show_id and t.watched) as theirs from pairs p)
      select r.user,r.friend,r.show_id as show,eps.season_number as season,eps.media_id as episode from places r join eps on eps.show_id=r.show_id and eps.place=r.mine+1 where r.mine>0 and r.mine-r.theirs=2
        and not exists(select 1 from email_sends said where said.user_id=r.user and 'near:'||r.friend||':'||r.show_id||':'||eps.season_number=any(said.keys))`),
    ({ user, friend, show, season, episode }): Found => ({ user, keys: [`near:${friend}:${show}:${season}`], about: { is: 'near', friend, show, episode, togo: 2 } })) },
  // Several answers mostly come together, so it waits until none came for 3 minutes, or 15 at the most.
  requests: { find: async (readers) => {
    const all = await rows<{ user: string; id: string; how: 'ready' | 'approved' | 'waits'; key: string; at: string }>(sql`select * from (select r.id as user,q.id,case when q.state='available' then 'ready' when q.state in ('declined','failed') then 'waits' else 'approved' end as how,
        'request:'||q.id||':'||case when q.state='available' then 'ready' when q.state in ('declined','failed') then 'waits' else 'approved' end||case when q.state in ('declined','failed') then ':'||extract(epoch from q.updated_at)::bigint else '' end as key,
        case when q.state='available' then q.ready_at when q.state='declined' then coalesce(q.answered_at,q.updated_at) when q.state='failed' then q.updated_at else q.answered_at end as at,r.since
      from ${of(readers, 'requests')} join media_requests q on q.user_id=r.id and q.state in ('available','declined','failed','approved','processing') and q.answered_by is distinct from case when q.state='available' then null else r.id end where ${own('r.id', sql`'requests'`)}) r
      where r.at>r.since and not exists(select 1 from email_sends said where said.user_id=r.user and r.key=any(said.keys)) order by r.at,r.id`);
    return grouped(all, ({ user, how }) => `${user} ${how}`).filter((some) => { const times = some.map(({ at }) => new Date(at).getTime()); return Math.max(...times) < Date.now() - 3 * MINUTE || Math.min(...times) < Date.now() - 15 * MINUTE; })
      .map((some): Found => ({ user: some[0]!.user, keys: some.map(({ key }) => key), about: { is: 'request', how: some[0]!.how, ids: some.map(({ id }) => id) } }));
  } },
  later: { find: async (readers) => grouped(await rows<{ user: string; id: string }>(sql`with came as materialized (select distinct coalesce(e.show_id,i.media_id) as id from provider_items i left join episodes e on e.media_id=i.media_id where i.kind in ('movie','episode') and i.arrived_at>now()-interval '2 days'),
        fresh as materialized (select came.id,(select min(i.arrived_at) from provider_items i where i.media_id=came.id or i.media_id in (select e.media_id from episodes e where e.show_id=came.id)) as at from came)
      select r.id as user,fresh.id from ${of(readers, 'later')} join tracking_state t on t.user_id=r.id and t.watchlist and not t.watched and not t.dropped join fresh on fresh.id=t.media_id and fresh.at>r.since join media m on m.id=fresh.id and not m.catalogue_excluded
      where coast_category_enabled(r.id,'screen') and ${unsaid(sql`'later:'||fresh.id`)} and not exists(select 1 from media_requests q where q.user_id=r.id and q.media_id=fresh.id and q.state in ('pending','approved','processing','available')) and ${reachable(sql`r.id`, sql`fresh.id`)}
      order by fresh.at,m.title`)).map((all): Found => ({ user: all[0]!.user, keys: all.map(({ id }) => `later:${id}`), about: { is: 'later', ids: all.map(({ id }) => id) } })) },
  access: { find: async (readers) => {
    const ends = await rows<{ user: string; at: string; key: string }>(sql`select * from (select r.id as user,u.membership_expires_at::text as at,'ends:'||extract(epoch from u.membership_expires_at)::bigint||case when u.membership_expires_at<=now()+interval '1 day' then ':1' else ':7' end as key
      from ${of(readers, 'access')} join users u on u.id=r.id and u.membership_expires_at>now() and u.membership_expires_at<=now()+interval '7 days') r where not exists(select 1 from email_sends said where said.user_id=r.user and r.key=any(said.keys))`);
    const answers = await rows<{ user: string; id: string }>(sql`select r.id as user,a.id from ${of(readers, 'access')} join access_asks a on a.user_id=r.id and a.settled_at>r.since and a.granted is not null and a.settled_by is distinct from r.id where ${unsaid(sql`'answer:'||a.id`)}`);
    return [...Array.from(ends, ({ user, at, key }): Found => ({ user, keys: [key], about: { is: 'ends', at } })), ...Array.from(answers, ({ user, id }): Found => ({ user, keys: [`answer:${id}`], about: { is: 'answer', ask: id } }))];
  } },
  accounts: { find: async (readers) => Array.from(await rows<{ user: string; id: string }>(sql`select r.id as user,n.id from ${of(readers, 'accounts')} join notifications n on n.user_id=r.id and n.kind='external-action' and n.source_key like 'outbox:cause:%:account:provider.authentication' and n.created_at>r.since and n.dismissed_at is null
      where ${unsaid(sql`'account:'||n.id`)}`), ({ user, id }): Found => ({ user, keys: [`account:${id}`], about: { is: 'account', note: id } })) },
  homes: { find: async (readers) => {
    const offers = await rows<{ user: string; id: string; key: string }>(sql`select r.id as user,h.id,'handover:'||h.id||':'||extract(epoch from h.handover_until)::bigint as key from ${of(readers, 'homes')} join home_profiles h on h.member_id=r.id and h.handover_until>now() and h.handover_until-interval '7 days'>r.since
      where ${unsaid(sql`'handover:'||h.id||':'||extract(epoch from h.handover_until)::bigint`)}`);
    const asks = await rows<{ user: string; id: string }>(sql`select r.id as user,i.id from ${of(readers, 'homes')} join home_invitations i on i.member_id=r.id and i.declined_at is null and i.expires_at>now() and i.created_at>r.since where ${unsaid(sql`'join:'||i.id`)}`);
    return [...Array.from(offers, ({ user, id, key }): Found => ({ user, keys: [key], about: { is: 'handover', profile: id } })), ...Array.from(asks, ({ user, id }): Found => ({ user, keys: [`join:${id}`], about: { is: 'join', invitation: id } }))];
  } },
  // An admin sends these, and they are put here right then.
  notices: { find: async () => [] },
  // A request that was declined has an email of its own.
  automations: { find: async (readers) => Array.from(await rows<{ user: string; id: string }>(sql`select r.id as user,n.id from ${of(readers, 'automations')} join notifications n on n.user_id=r.id and n.kind='automation' and n.source_key like 'automation:%' and n.created_at>r.since and n.title not like '% was declined'
      where ${unsaid(sql`'automation:'||n.id`)}`), ({ user, id }): Found => ({ user, keys: [`automation:${id}`], about: { is: 'automation', note: id } })) },
  // Only when someone is new among them. Who waits longer than that is in it again, but alone they don't bring one every day.
  waiting: { find: async (readers) => (await Promise.all(readers.map(async (reader): Promise<Found | undefined> => {
    const all = await waits(reader), since = Math.max(Date.parse(reader.since.waiting!), 0), told = new Set(Array.from(await rows<{ key: string }>(sql`select distinct unnest(keys) as key from email_sends where user_id=${reader.id}::uuid and kind='waiting'`), ({ key }) => key));
    return all.some(({ key, at }) => !told.has(key) && new Date(at).getTime() > since) ? { user: reader.id, keys: all.map(({ key }) => key), about: { is: 'waiting' } } : undefined;
  }))).filter((one) => one !== undefined) },
  trouble: { find: async (readers) => {
    const open = Array.from(await openTrouble()), found: Found[] = [];
    for (const reader of readers) {
      const told = Array.from(await rows<{ keys: string[]; about: About; state: string }>(sql`select keys,about,state from email_sends where user_id=${reader.id}::uuid and kind='trouble' and created_at>now()-interval '14 days' order by created_at`)), keys = new Set(told.flatMap((one) => one.keys));
      for (const { key, title, body, at } of open) {
        const since = new Date(at), name = `${key}:${Math.round(since.getTime() / 1000)}`;
        // A backup that fails again the next night is the same trouble as long as no other worked in between.
        const last = told.findLast(({ about }) => about.is === 'trouble' && about.key === key), still = key === 'backup' && last && !keys.has(`works:${last.keys[0]}`);
        if (keys.has(name) || still || since.getTime() > Date.now() - HOUR || since.getTime() < Math.max(Date.parse(reader.since.trouble!), Date.now() - 48 * HOUR)) continue;
        found.push({ user: reader.id, keys: [name], about: { is: 'trouble', key, ...troubleWords(title, body), since: since.toISOString() } });
      }
      for (const { about, keys: [name], state } of told) if (state === 'sent' && about.is === 'trouble' && !open.some(({ key }) => key === about.key) && !keys.has(`works:${name}`)) found.push({ user: reader.id, keys: [`works:${name}`], about: { is: 'works', title: about.title, since: about.since, at: new Date().toISOString() } });
    }
    return found;
  } },
};
/** One title that whoever it is can play. The list of all of them is too long to make for one. */
function reachable(user: SQL, title: SQL) {
  return sql`exists(select 1 from availability a join provider_connections c on c.id=a.connection_id and c.user_id=a.user_id and c.status='connected' join provider_instances p on p.id=c.instance_id and p.enabled
    where a.user_id=${user} and a.state='available' and (a.media_id=${title} or a.media_id in (select e.media_id from show_episodes e where e.show_id=${title})))`;
}

const valueOf = (right: string, value: RightValue) => (right === 'bitrate' && typeof value === 'number' ? `${value} Mbps` : right === 'age' && typeof value === 'number' ? `Up to ${value}` : value === 'all' ? 'All of them' : Array.isArray(value) ? String(value.length) : 'Yes');
/** What it says now, or nothing once there is nothing left to say. */
export async function write(about: Exclude<About, { is: 'news' }>, reader: Reader, now = new Date()): Promise<Message | undefined> {
  const { zone, at } = reader;
  switch (about.is) {
    case 'asked': {
      const party = await partyOf(about.plan, reader), open = party?.slots.map((slot) => new Date(slot)).filter((slot) => slot > now), host = party && await who(party.host, reader.id);
      if (!party || !host || party.answer !== 'asked' || !(party.slots.length ? open!.length : party.at > now)) return undefined;
      const day = named(party.at, zone, now), when = party.slots.length ? null : `${large(day)} at ${time(party.at, zone)}`;
      return partyLetter(host, { name: party.name, on: party.on, also: party.guests.filter(({ answer }) => answer !== 'no').map(({ name }) => name), day, when, choices: open!.length, date: date(party.at, zone), long: party.long, href: at(`/planning?party=${about.plan}`), look: party.look });
    }
    case 'soon': {
      const party = await partyOf(about.plan, reader), left = party ? party.at.getTime() - now.getTime() : 0, mine = party?.host === reader.id;
      if (!party || left < 5 * MINUTE || left > 61 * MINUTE || (!mine && party.answer !== 'yes')) return undefined;
      const host = mine ? undefined : (await who(party.host, reader.id, false))?.name;
      return soonLetter({ name: party.name, minutes: left > 55 * MINUTE ? 60 : Math.round(left / MINUTE / 5) * 5, when: `${large(named(party.at, zone, now))} at ${time(party.at, zone)}`, host, coming: [...(host ? [host] : []), ...party.guests.filter(({ answer }) => answer === 'yes').map(({ name }) => name)], long: party.long, href: at(`/planning?party=${about.plan}`), look: party.look });
    }
    case 'friend': {
      const [one] = [...await rows<{ from: string }>(sql`select requested_by as from from friendships where id=${about.friendship}::uuid and state='pending' and ${reader.id}::uuid in (user_a,user_b)`)], from = one && await who(one.from, reader.id);
      return from && friendLetter(from, at('/for-you?friends=true'));
    }
    case 'tips': {
      const all = [...await rows<{ work: string; from: string }>(sql`select t.work_id as work,u.username as from from social_recommendations t join users u on u.id=t.sender_id and not u.disabled where t.id in (${sql.join(about.ids.map((id) => sql`${id}::uuid`), sql`,`)}) and t.recipient_id=${reader.id}::uuid and t.state='pending' order by t.created_at`)];
      const titles = await titlesOf(reader, [...new Set(all.map(({ work }) => work))]), from = (id: string) => [...new Set(all.filter(({ work }) => work === id).map((one) => one.from))].join(' and ');
      return titles.length ? tipsLetter(titles.map(({ id, title }) => ({ ...title, from: from(id) })), at('/for-you?notifications=true', '/for-you?notifications=true&notificationKind=recommendation')) : undefined;
    }
    case 'near': {
      const [friend, [show], [episode], seen] = [await who(about.friend, reader.id, false), await titlesOf(reader, [about.show], [], ['top', 'ticket']), await titlesOf(reader, [about.episode], [], []), [...await rows(sql`select 1 from tracking_state where user_id=${reader.id}::uuid and media_id=${about.episode}::uuid and watched`)].length];
      return friend && show && episode && !seen ? nearLetter(friend.name, about.togo, show.title, { season: episode.item.seasonNumber ?? 1, episode: episode.item.episodeNumber ?? 1, long: knownMinutes(episode.item) ? long(knownMinutes(episode.item)) : '' }) : undefined;
    }
    case 'request': {
      const states = { ready: sql`'available'`, approved: sql`'approved','processing'`, waits: sql`'declined','failed'` }[about.how];
      const all = [...await rows<{ media: string; at: string; said: string | null }>(sql`select media_id as media,created_at::text as at,decline_reason as said from media_requests where id in (${sql.join(about.ids.map((id) => sql`${id}::uuid`), sql`,`)}) and user_id=${reader.id}::uuid and state in (${states}) order by created_at`)];
      const titles = await titlesOf(reader, [...new Set(all.map(({ media }) => media))]), first = about.ids[0], back = '/for-you?notifications=true&notificationKind=request';
      const ago = (from: string) => { const days = (Date.parse(dayAt(now, zone)) - Date.parse(dayAt(new Date(from), zone))) / 86_400_000; return days < 1 ? undefined : days < 7 ? weekday(new Date(from), zone) : date(new Date(from), zone); };
      return titles.length ? requestLetter(about.how, titles.map(({ id, title }) => { const one = all.find(({ media }) => media === id)!; return { ...title, on: ago(one.at), said: one.said ?? undefined }; }), at(titles.length === 1 ? `/requests?one=${first}` : '/requests?mine=1', back)) : undefined;
    }
    case 'later': {
      const still = [...await rows<{ id: string }>(sql`select t.media_id as id from tracking_state t join media on media.id=t.media_id where t.user_id=${reader.id}::uuid and t.watchlist and not t.watched and t.media_id in (${sql.join(about.ids.map((id) => sql`${id}::uuid`), sql`,`)}) and ${hasPermittedMediaSource(reader.id)}`)].map(({ id }) => id);
      const titles = await titlesOf(reader, about.ids.filter((id) => still.includes(id)));
      return titles.length ? laterLetter(titles.map(({ title }) => title), at('/lists', '/lists?view=watchlist')) : undefined;
    }
    case 'ends': {
      const [one] = [...await rows<{ at: string }>(sql`select membership_expires_at::text as at from users where id=${reader.id}::uuid and membership_expires_at>now()`)], end = one && new Date(one.at);
      // Renewed, or given another day: then that day has an email of its own.
      if (!end || end.getTime() !== new Date(about.at).getTime()) return undefined;
      const day = named(end, zone, now);
      return endsLetter(reader.name, day === 'today' || /\d/.test(day) ? date(end, zone) : day, `${weekday(end, zone)}, ${date(end, zone)}`, await ownerName(), day === 'tomorrow');
    }
    case 'answer': {
      const [one] = [...await rows<{ right: string; value: RightValue; granted: boolean; by: string | null }>(sql`select a.right,a.value,a.granted,coalesce(nullif(u.settings#>>'{profile,displayName}',''),u.username) as by from access_asks a left join users u on u.id=a.settled_by where a.id=${about.ask}::uuid and a.settled_at is not null`)];
      return one && answerLetter(one.by ?? undefined, one.granted, rightOf(one.right)?.label ?? 'What you asked for', valueOf(one.right, one.value), one.granted && one.right === 'libraries', at('/for-you'));
    }
    case 'account': {
      const [one] = [...await rows<{ title: string }>(sql`select title from notifications n where id=${about.note}::uuid and dismissed_at is null and not exists(select 1 from outbox_actions job where job.id=${sql.raw(notificationJobSql('n'))} and job.state in ('cancelled','succeeded') and not ${sql.raw(causeOpenSql('n', 'job'))})`)], service = /^Check your (.+) connection$/.exec(one?.title ?? '')?.[1];
      return service ? accountLetter(service, at('/settings/connections')) : undefined;
    }
    case 'handover': case 'join': {
      const [one] = [...await rows<{ owner: string; until: string; inside: number }>(about.is === 'join'
        ? sql`select owner_id as owner,expires_at::text as until,1+(select count(*)::int from home_profiles h where h.owner_id=i.owner_id) as inside from home_invitations i where id=${about.invitation}::uuid and member_id=${reader.id}::uuid and declined_at is null and expires_at>now()`
        : sql`select owner_id as owner,handover_until::text as until,1+(select count(*)::int from home_profiles h where h.owner_id=p.owner_id) as inside from home_profiles p where id=${about.profile}::uuid and member_id=${reader.id}::uuid and handover_until>now()`)], owner = one && await who(one.owner, reader.id);
      return owner && (about.is === 'join' ? joinLetter : handoverLetter)(owner, one.inside, date(new Date(one.until), zone), at(`/settings/account?view=profile&home=${about.is === 'join' ? about.invitation : about.profile}`));
    }
    case 'notice': {
      const from = await who(about.from, reader.id);
      return from && noticeLetter(from, about, (await titlesOf(reader, about.picks, ['poster'], [])).map(({ title }) => title), at('/for-you'));
    }
    case 'automation': {
      const [one] = [...await rows<{ title: string; body: string | null; work: string | null; from: string | null }>(sql`select n.title,n.body,n.data->>'workId' as work,a.name as from from notifications n left join automation_runs run on run.id::text=n.data->>'subjectId' left join automations a on a.id=run.automation_id where n.id=${about.note}::uuid`)];
      const [title] = one?.work ? await titlesOf(reader, [one.work]) : [];
      return one && automationLetter({ title: one.title, body: one.body ?? undefined }, one.from ?? undefined, title?.title, at('/for-you?notifications=true'));
    }
    case 'said': {
      const [title] = about.work ? await titlesOf(reader, [about.work]) : [];
      return automationLetter(about, about.from, title?.title, at('/for-you'));
    }
    case 'waiting': {
      const all = await waits(reader), requests = all.every(({ key }) => key.startsWith('request:'));
      return all.length ? waitingLetter(all.map(({ who, what }) => [who, what]), requests ? at('/requests', '/settings/requests') : at('/backstage/people', '/settings/users')) : undefined;
    }
    case 'trouble': return [...await openTrouble()].some(({ key }) => key === about.key) ? troubleLetter(about.title, about.line, `${large(named(new Date(about.since), zone, now))}, ${time(new Date(about.since), zone)}`, at('/backstage', '/settings/jobs')) : undefined;
    case 'works': {
      const what = about.title.replace(/ needs you$/, ''), say = (moment: string) => `${large(named(new Date(moment), zone, now))}, ${time(new Date(moment), zone)}`;
      return worksLetter(what === about.title ? 'What was broken' : what, say(about.since), say(about.at));
    }
  }
}
/** Whether it is time for one that comes once a day. */
export const dueHour = (reader: Reader, kind: EmailKind, now: Date) => daily[kind] === undefined || hourAt(now, reader.zone) >= daily[kind]!;
