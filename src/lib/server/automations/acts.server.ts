// What an automation does through what Coast has elsewhere: lists, requests, settings, access and messages. Each goes through the same
// door as when someone does it by hand, so the same rules hold and nothing here writes around them. Each can also be done again and
// changes nothing then, and says in a few words what came of it.
import type { Automation } from '#lib/automations/ready.js';
import type { Step } from '#lib/automations/steps.js';
import { formats, type News } from '#lib/webhooks/model.js';
import type { SessionUser } from '../auth';
import type { getSql } from '../db';
import { AppError } from '../security/errors';
import { whole } from './checks.server';
import type { About } from './engine.server';

type Sql = ReturnType<typeof getSql>;
export type Doing = {
  db: Sql; now: Date; about: About; owner: SessionUser; auto: Automation;
  /** Whoever it is about, or the owner when it is about nobody. */
  person: string;
  /** This step of this run, and when it was first here. */
  key: string; began: Date;
  who: () => Promise<string>; what: () => Promise<string>;
  /** Whoever a message goes to, as it is set. */
  people: () => Promise<string[]>;
};
type Act = (c: Doing, set: Step['set']) => Promise<string>;
const day = 86_400_000;
const many = (n: number, one: string, more: string) => `${n} ${n === 1 ? one : more}`;
const words = (set: Step['set']) => `${set.words ?? ''}`.trim();

/** A list with a name of its own, and whose it is. */
async function named(db: Sql, id: unknown) {
  const [list] = await db<{ id: string; person: string; name: string }[]>`select id, user_id as person, name from lists where id::text = ${`${id}`}`;
  if (!list) throw new AppError(404, 'This list is gone.');
  return list;
}
const showOf = async (db: Sql, title: string) => (await db<{ id: string }[]>`select ${whole(db, title)} as id`)[0].id;
/** Puts it on a list or takes it off. Lists keep whole shows, and only what they watched goes by the episode. */
const turn = (on: boolean): Act => async ({ db, about, person, what }, { which }) => {
  const title = about.title!, show = await showOf(db, title);
  if (which === 'up-next') {
    const { setUpNext } = await import('#lib/core/lists/up-next.server.js');
    await setUpNext(person, { mediaId: show, queued: on });
  } else if (which === 'later' || which === 'watched') {
    const { track } = await import('#lib/core/tracking/service.server.js');
    await track(person, which === 'later' ? { mediaId: show, action: 'watchlist', value: on } : { mediaId: title, action: on ? 'watch' : 'unwatch', acknowledged: true });
  } else {
    const { addListItem, removeListItem } = await import('#lib/core/lists/service.server.js'), list = await named(db, which);
    const there = await db<{ id: string }[]>`select id from list_items where list_id = ${list.id} and media_id in (${title}, ${show})`;
    if (on && !there.length) await addListItem(list.person, list.id, show);
    if (!on) for (const { id } of there) await removeListItem(list.person, list.id, id);
    return on ? `${await what()} is on ${list.name}` : `${await what()} is off ${list.name}`;
  }
  const name = { 'up-next': 'Up next', later: 'Later', watched: 'Watched' }[`${which}`];
  return `${await what()} is ${on ? 'on' : 'off'} ${name}`;
};
/** The seasons it asks for, out of the ones there are. */
const chosen = (set: Step['set'], all: number[]) => { const seasons = all.toSorted((a, b) => a - b); return set.seasons === 'all-of-them' ? seasons : seasons.length ? [set.seasons === 'the-first' ? seasons[0] : seasons.at(-1)!] : []; };
const rights: Record<string, string> = { playing: 'playback', requests: 'requests', parties: 'parties', sharing: 'sharing', converting: 'convert', 'every-library': 'libraries' };

/** The friends of the owner who can be asked to a party, those who were here last first, and at most as many as fit in one. */
export async function askable(db: Sql, owner: string, home = false) {
  const { most } = await import('#lib/planning/parties.js');
  return (await db<{ id: string }[]>`select u.id from friendships f join users u on u.id = case when f.user_a = ${owner} then f.user_b else f.user_a end left join user_presence p on p.user_id = u.id
    where f.state = 'accepted' and ${owner}::uuid in (f.user_a, f.user_b) and not u.disabled and coalesce(u.membership_expires_at > now(), true)
      and coast_feature_enabled(u.id, 'social') and coast_feature_enabled(u.id, 'parties') and coast_feature_enabled(u.id, 'planning')
      and (not ${home} or u.id in (select member_id from home_profiles where owner_id = coalesce((select owner_id from home_profiles where member_id = ${owner}), ${owner}) union all select owner_id from home_profiles where member_id = ${owner}))
    order by p.active_at desc nulls last, u.id limit ${most.asked}`).map(({ id }) => id);
}
/** Whoever said they are in, when they were asked before, also when that is nobody. Otherwise everyone who can be asked. */
const along = async ({ db, about, owner }: Doing, home = false) => {
  const all = await askable(db, owner.id, home), said = about.came && all.filter((id) => about.came![id] === 'in');
  return said ?? all;
};
/** Asks them to a party, unless the same title is planned in that time already. */
async function party({ db, owner }: Doing, title: string, friends: string[], at: Date, from: Date, to: Date | null) {
  if ((await db`select 1 from media_plans where user_id = ${owner.id} and state = 'scheduled' and titles @> jsonb_build_array(${title}::text) and starts_at > ${from} and (${to}::timestamptz is null or starts_at < ${to}) limit 1`).length) return false;
  await (await import('#lib/planning/parties.server.js')).planParty(owner.id, { titles: [title], friends, startsAt: at.toISOString() });
  return true;
}
const week = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'], hour = 3_600_000;
/** The next such evening, far enough ahead for people to answer. */
export function evening(day: unknown, at: unknown, now: Date) {
  const [h, m] = `${at}`.split(':').map(Number), next = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m);
  while (next.getTime() < now.getTime() + hour || (day !== 'any-day' && week[next.getDay()] !== day)) next.setDate(next.getDate() + 1);
  return next;
}

export const acts: Record<string, Act> = {
  list: turn(true),
  unlist: turn(false),
  sort: async ({ db }, { which, by }) => {
    const { reorderList } = await import('#lib/core/lists/service.server.js'), list = await named(db, which);
    const entries = await db<{ id: string; position: number }[]>`select i.id, i.position from list_items i left join media m on m.id = i.media_id left join user_taste_scores t on t.work_id = i.media_id and t.user_id = ${list.person}
      where i.list_id = ${list.id} order by ${by === 'shortest-first' ? db`m.runtime_minutes nulls last` : by === 'best-match-first' ? db`t.score desc nulls last` : db`i.added_at desc`}, i.position`;
    // Written only when something moves, since it goes on to every service the list is shared with.
    if (entries.every(({ position }, at) => position === at)) return `${list.name} is in order`;
    await reorderList(list.person, list.id, entries.map(({ id }) => id));
    return `Sorted ${list.name}`;
  },
  'new-list': async ({ db, about, owner, auto }, set) => {
    const { createList } = await import('#lib/core/lists/service.server.js'), name = (words(set) || auto.name).slice(0, 120);
    if ((await db`select 1 from lists where user_id = ${owner.id} and lower(name) = lower(${name}) limit 1`).length) return `${name} is there already`;
    await createList(owner.id, { name, ...(about.title ? { mediaId: await showOf(db, about.title) } : {}) });
    return `Made ${name}`;
  },
  rewatch: async ({ about, person, began, what }) => {
    const { setRewatch } = await import('#lib/core/tracking/rewatch.server.js');
    await setRewatch(person, { mediaId: about.title!, startedAt: new Date(Math.min(began.getTime(), Date.now())).toISOString() });
    return `A rewatch of ${await what()} began`;
  },
  'look-up': async ({ db, about, what }) => {
    await (await import('#lib/catalogue/service.server.js')).refreshMedia(await showOf(db, about.title!));
    return `Looked up ${await what()} again`;
  },

  'ask-for': async ({ db, about, person, who, what }, set) => {
    const [{ requestMedia, requestOptions }, { canRequestSeason }] = await Promise.all([import('#lib/providers/seerr/requests.server.js'), import('#lib/media/requests.js')]);
    const mediaId = await showOf(db, about.title!), [{ kind } = { kind: '' }] = await db<{ kind: string }[]>`select kind from media where id = ${mediaId}`;
    if (kind !== 'movie' && kind !== 'show') return 'Only movies and shows can be requested';
    for (const { instanceId, variants: { standard } } of await requestOptions(person, mediaId)) {
      if (!standard?.requestable) continue;
      const all = standard.seasons, seasons = kind === 'show' ? chosen(set, all.map(({ number }) => number)).filter((one) => canRequestSeason(standard, all.find(({ number }) => number === one)!)) : [];
      if (kind === 'show' && !seasons.length) continue;
      await requestMedia(person, { mediaId, instanceId, is4k: false, seasons });
      return `Requested ${await what()}${about.person ? ` for ${await who()}` : ''}`;
    }
    return `${await what()} is there already, or can’t be requested`;
  },
  follow: async ({ db, about, person, what }) => {
    const mediaId = await showOf(db, about.title!);
    if (!(await db`select 1 from media where id = ${mediaId} and kind = 'show'`).length) return 'Only shows can be followed';
    if ((await db`select 1 from request_follows where user_id = ${person} and media_id = ${mediaId} limit 1`).length) return `${await what()} is followed already`;
    await (await import('#lib/providers/seerr/follows.server.js')).followShow(person, { mediaId, on: true });
    return `Follows ${await what()}`;
  },
  change: async ({ db, about, what }, set) => {
    const { manageRequest } = await import('#lib/providers/seerr/requests.server.js');
    const [row] = await db<{ person: string; title: string; state: string; seasons: number[] }[]>`select user_id as person, media_id as title, state, seasons from media_requests where id = ${about.request!}`;
    if (!row?.seasons.length) return 'Only a show has seasons to choose';
    if (row.state !== 'pending') return 'It was answered already';
    const there = await db<{ number: number }[]>`select season_number as number from seasons where show_id = ${row.title} and season_number > 0`, seasons = chosen(set, there.map(({ number }) => number));
    if (!seasons.length) return 'Coast doesn’t know its seasons';
    await manageRequest(row.person, about.request!, 'change', null, { seasons });
    return `${await what()} asks for ${seasons.length === 1 ? `season ${seasons[0]}` : `${seasons.length} seasons`} now`;
  },

  cap: async ({ owner }, { to }) => {
    await (await import('#lib/application/configuration.server.js')).updateConfig(owner, { maxBitrateMbps: +to });
    return `No stream gets more than ${to} Mbps`;
  },
  setting: async ({ owner }, { which, to }) => {
    const on = to === 'on', [change, name] = ({ requests: [{ enableRequests: on }, 'Requests'], converting: [{ allowTranscoding: on }, 'Converting'], 'new-accounts': [{ registrationMode: on ? 'open' : 'invite' }, 'New accounts'],
      'artwork-copies': [{ cacheTmdbArtwork: on, cacheServerArtwork: on }, 'Artwork copies'] } as Record<string, [object, string]>)[`${which}`];
    await (await import('#lib/application/configuration.server.js')).updateConfig(owner, change);
    return `${name}: ${on ? 'on' : 'off'}`;
  },
  world: async ({ db, owner }, { which, to }) => {
    const [world] = await db<{ name: string }[]>`select name from universes where id::text = ${`${which}`}`;
    await (await import('#lib/worlds/shown.server.js')).showWorld(owner, `${which}`, { on: to === 'shown' });
    return `${world?.name ?? 'The world'} is ${to === 'shown' ? 'shown' : 'hidden'}`;
  },
  // It acts for the owner, so what only the owner changes stays theirs unless the owner locked this one too.
  other: async ({ owner, auto }, { which, to }) => {
    const { saveAutomation } = await import('./store.server'), { everyAutomation } = await import('./names.server'), one = (await everyAutomation()).find(({ id }) => id === which), on = to === 'on';
    if (!one) throw new AppError(404, 'This automation is gone.');
    if (one.locked && !auto.locked) throw new AppError(403, `Only a locked automation can turn ${one.name} on or off, because that one is locked.`);
    if (one.on === on) return `${one.name} is ${to} already`;
    await saveAutomation(owner, one.id, { on });
    return `Turned ${one.name} ${to}`;
  },

  recommend: async ({ db, about, owner, what }, { who: to }) => {
    const workId = await showOf(db, about.title!);
    if ((await db`select 1 from social_recommendations where sender_id = ${owner.id} and recipient_id::text = ${`${to}`} and work_id = ${workId} limit 1`).length) return 'They got this one from you already';
    await (await import('#lib/social/service.server.js')).recommend(owner.id, { recipientId: `${to}`, workId });
    return `Recommended ${await what()}`;
  },
  // Without a title it takes a movie that is on the lists of those who are asked, as far as they let the owner see them, or on the owner's own.
  plan: async (c, set) => {
    const friends = await along(c, set.who === 'home');
    if (!friends.length) return c.about.came ? 'Nobody said they are in' : 'Nobody can be asked to a party';
    let title = c.about.title;
    if (!title) {
      const { partyChoices } = await import('#lib/planning/parties.server.js');
      for (const whose of [friends, []]) title ??= (await partyChoices(c.owner.id, new URL(`http://coast/?${new URLSearchParams(whose.map((id) => ['friend', id]))}`), true)).titles[0]?.id;
      if (!title) return 'No movie that can be played here is on anyone’s list';
    }
    const at = evening(set.day, set.at, c.now), [row] = await c.db<{ name: string }[]>`select coalesce((select title from media where id = ${title}), (select title from music_works where id = ${title}), (select title from reading_works where id = ${title}), 'A title') as name`;
    return await party(c, title, friends, at, c.now, null) ? `Asked ${many(friends.length, 'friend', 'friends')} to ${row.name}` : `${row.name} is planned already`;
  },
  // Nobody can press play for someone else. So everyone is asked for right now, and the owner is told to open it.
  'open-party': async (c) => {
    const friends = await along(c), now = Math.max(c.now.getTime(), Date.now());
    if (!friends.length) return c.about.came ? 'Nobody said they are in' : 'Nobody can be asked to a party';
    return await party(c, c.about.title!, friends, new Date(now + 5 * 60_000), new Date(now - 3 * hour), new Date(now + hour)) ? `Asked ${many(friends.length, 'friend', 'friends')} along, for right now` : `A party for ${await c.what()} is on already`;
  },
  // The one they host now. Someone may begin or end something in it just then, so it is tried once more.
  'end-party': async ({ db, about, person, who }) => {
    const { commandRoom } = await import('#lib/playback/synced/service.server.js'), host = about.person ?? person;
    for (let tries = 0; ; tries++) {
      const [room] = await db<{ id: string; revision: number }[]>`select id, revision from synced_rooms where host_id = ${host} and ended_at is null and created_at > now() - interval '24 hours' order by created_at desc limit 1`;
      if (!room) return `${await who()} has no party going`;
      try { await commandRoom(host, room.id, { revision: room.revision, action: 'end' }); return `Ended ${await who()}’s party`; } catch (cause) { if (tries) throw cause; }
    }
  },

  'access-to': async ({ owner, about, began, who }, set) => {
    const { setException } = await import('../auth/people.server'), give = set.do === 'give', until = new Date(began.getTime() + +set.days * day).toISOString(), what = (set.what as string[]).filter((one) => rights[one] && (give || one !== 'every-library'));
    for (const one of what) await setException(owner, about.person!, { right: rights[one], value: one === 'every-library' ? 'all' : give, until });
    return what.length ? `${give ? 'Gave' : 'Took from'} ${await who()} ${many(what.length, 'right', 'rights')} for ${many(+set.days, 'day', 'days')}` : 'No access was chosen';
  },
  move: async ({ db, owner, about, who }, { to }) => {
    const { moveToGroup } = await import('../auth/people.server'), [group] = await db<{ id: string; name: string }[]>`select id, name from invite_presets where id::text = ${`${to}`}`;
    if (!group) throw new AppError(404, 'This group is gone.');
    if ((await db`select 1 from users where id = ${about.person!} and group_id = ${group.id}`).length) return `${await who()} is in ${group.name} already`;
    const { version } = await moveToGroup(owner, about.person!, { groupId: group.id }) as { version: string };
    await moveToGroup(owner, about.person!, { groupId: group.id, confirm: version });
    return `${await who()} is in ${group.name}`;
  },
  // The link itself is never kept, so the note leads to the invite, where whoever may invite makes its link. One that is still open is enough.
  invite: async ({ db, owner, auto, key }, set) => {
    const [group] = await db<{ name: string }[]>`select name from invite_presets where id::text = ${`${set.to}`}`;
    if (!group) throw new AppError(404, 'This group is gone.');
    if ((await db`select 1 from registration_invites where preset_id::text = ${`${set.to}`} and created_by = ${owner.id} and label = ${auto.name} and not member_issued and revoked_at is null and expires_at > now() and claim_count < max_uses limit 1`).length) return `An invite to ${group.name} is still open`;
    const { createInvite } = await import('../auth/invites.server'), { notifyMany } = await import('../notifications'), { getConfig } = await import('../config'), { reaches } = await import('#lib/auth/admin-areas.js');
    const { id, expiresAt } = await createInvite(owner, { presetId: `${set.to}`, days: +set.days, maxUses: +set.most, label: auto.name });
    const others = reaches((await getConfig()).adminAreas.people, 'change');
    const to = await db<{ id: string }[]>`select id from users where role = 'admin' and not disabled and coalesce(membership_expires_at > now(), true) and (owner or ${others})`;
    await notifyMany(to.map((admin) => ({ userId: admin.id, kind: 'automation', sourceKey: `automation:${key}`, title: `An invite to ${group.name} is ready`,
      body: `For ${many(+set.most, 'person', 'people')}, good for ${many(Math.round((expiresAt.getTime() - Date.now()) / day), 'day', 'days')}. Open it to make its link.`, data: { actorId: admin.id, subjectId: key.split(':')[0], destination: `/backstage/people/invites/${id}` } })), db);
    return `Made an invite to ${group.name}`;
  },
  suspend: async ({ owner, about, who }) => {
    await (await import('../auth')).updateUser(owner, about.person!, { disabled: true });
    return `Suspended ${await who()}`;
  },

  // Nobody gets one who doesn't take emails from automations. Once put down under this key it isn't sent again.
  email: async ({ about, auto, key, people }, set) => {
    const { mailReady } = await import('../mail/index.server'), to = await people();
    if (!to.length) return 'This is about nobody, so nobody gets an email';
    if (!await mailReady()) throw new AppError(409, 'Coast has no mail server yet.');
    const { putDown, readers } = await import('../emails/round.server'), all = (await readers(to)).filter(({ kinds }) => kinds.includes('automations')), said = words(set);
    await putDown('automations', all.map(({ id }) => ({ user: id, keys: [`step:${key}`], about: { is: 'said' as const, title: said || about.what || auto.name, from: auto.name, ...(about.title ? { work: about.title } : {}) } })));
    return all.length ? `Emailed ${many(all.length, 'person', 'people')}` : 'Nobody it goes to takes emails from automations';
  },
  // It goes outside of Coast, so it names titles and never people.
  hook: async ({ db, about, auto, key, what }, set) => {
    const format = formats.find((one) => one === set.to)!, hooks = await db<{ id: string }[]>`select id from server_webhooks where format = ${format} and "on"`;
    if (!hooks.length) throw new AppError(409, 'There is no webhook of this kind that is on.');
    const news: News = { kind: 'automation', title: words(set) || auto.name, lines: about.title ? [await what()] : [], path: about.title ? `/media/${about.title}` : '/for-you' };
    for (const { id } of hooks) await db`insert into server_webhook_sends(webhook_id, keys, news) select ${id}, ${db.array([`step:${key}`], 'text')}, ${JSON.stringify(news)}::jsonb where not exists (select 1 from server_webhook_sends where webhook_id = ${id} and ${`step:${key}`} = any(keys))`;
    return `Sent to ${many(hooks.length, 'webhook', 'webhooks')}`;
  },
};
