import * as v from 'valibot';
import { getSql } from '#lib/server/db/index.js';
import { getFeatureConfig } from '#lib/server/features.js';
import { AppError } from '#lib/server/security/errors.js';
import { notify } from '#lib/server/notifications/index.js';
import { streamAvatar } from '#lib/core/profile/avatar-storage.server.js';
import { seenPerson } from '#lib/playback/synced/lines.server.js';
import { recommend } from '#lib/social/service.server.js';
import { answerTitle, feltSigns, guestAwaySeconds, guestNameLength, guestPicture, guestWordsLength, plainLine, type SharedAnswer } from './guest-policy';
import { nextSharePage } from './policy';
import type { shareViewer } from './service.server';

type Viewer = Awaited<ReturnType<typeof shareViewer>>;
type Profile = { name: string; picture: string | null };
export type SharedPerson = { id: string; name: string; picture?: string; host: boolean; you: boolean; coming: boolean; here: boolean };
export type SharedGuest = {
  /** Only when the sender said so. */
  sender?: { name: string; picture?: string };
  /** What this person said of themselves. An account of this Coast fills it in. */
  you: { name?: string; picture?: string };
  /** What they thought, once sent, and then what the sender gave it. */
  answer?: SharedAnswer; theirs?: number;
  /** They have this title themselves, and a friend sent it: it waits for them on its own page. */
  yours?: boolean;
  /** Everyone watches at the same time. */
  party?: { startsAt?: string; people: SharedPerson[] };
};

const profile = (db: ReturnType<typeof getSql>, table: string) => db.unsafe(`coalesce(nullif(${table}.settings#>>'{profile,displayName}',''),${table}.username)`);
/** An uploaded picture lives behind a sign-in, so a guest gets it through the link. */
const senderFace = (picture: string | null) => guestPicture(picture) ?? (picture?.startsWith('/api/v1/profile/avatar/') ? '/api/share/sender' : undefined);

export async function guestState(viewer: Viewer): Promise<SharedGuest> {
  const db = getSql();
  // The page asks every two seconds. Being here only has to be known to within a few.
  if (viewer.together) seenPerson(viewer.viewer_id, viewer.id);
  if (viewer.together) await db`update share_viewers set here_at=now() where id=${viewer.viewer_id} and (here_at is null or here_at<now()-interval '5 seconds')`;
  const [row] = await db<{ owner: string; ownerPicture: string | null; name: string | null; picture: string | null; account: string | null; accountPicture: string | null;
    stars: number | null; felt: string | null; words: string | null; answered: boolean; rating: number | null; yours: boolean }[]>`
    select ${profile(db, 'o')} as owner,o.settings#>>'{profile,avatar}' as "ownerPicture",v.name,v.picture,
      ${profile(db, 'u')} as account,u.settings#>>'{profile,avatar}' as "accountPicture",
      v.stars,v.felt,v.words,v.answered_at is not null as answered,
      case when v.answered_at is not null and s.signed then (select value from ratings r where r.user_id=s.owner_id and r.media_id=s.work_id) end as rating,
      s.signed and not s.together and not v.host and exists(select 1 from friendships f where f.state='accepted' and f.user_a=least(s.owner_id,v.user_id) and f.user_b=greatest(s.owner_id,v.user_id))
        and exists(select 1 from availability a join provider_connections c on c.id=a.connection_id and c.status='connected' where a.user_id=v.user_id and a.media_id=s.work_id and a.state='available') as yours
    from share_viewers v join playback_shares s on s.id=v.share_id join users o on o.id=s.owner_id left join users u on u.id=v.user_id
    where v.id=${viewer.viewer_id}`;
  if (!row) throw new AppError(410, 'This invitation is unavailable.');
  return {
    sender: viewer.signed ? { name: row.owner, picture: senderFace(row.ownerPicture) } : undefined,
    you: { name: row.name ?? row.account ?? undefined, picture: guestPicture(row.picture) ?? guestPicture(row.accountPicture) },
    answer: row.answered ? { stars: row.stars ?? 0, felt: row.felt ?? undefined, words: row.words ?? undefined } : undefined,
    theirs: row.rating ?? undefined, yours: row.yours || undefined,
    party: viewer.together ? { startsAt: viewer.starts_at ? new Date(viewer.starts_at).toISOString() : undefined, people: await people(viewer, { name: row.owner, picture: row.ownerPicture }) } : undefined,
  };
}

/** Whoever said they are coming, and the one with the controls. Someone who only looked stays unseen. */
async function people(viewer: Viewer, owner: Profile): Promise<SharedPerson[]> {
  const db = getSql();
  const rows = await db<{ id: string; host: boolean; name: string | null; picture: string | null; coming: boolean; here: boolean }[]>`
    select v.id,v.host,coalesce(v.name,${profile(db, 'u')}) as name,coalesce(v.picture,u.settings#>>'{profile,avatar}') as picture,
      v.coming_at is not null as coming,coalesce(v.here_at>now()-${guestAwaySeconds}*interval '1 second',false) as here
    from share_viewers v left join users u on u.id=v.user_id
    where v.share_id=${viewer.id} and (v.host or v.coming_at is not null or v.id=${viewer.viewer_id}) and v.removed_at is null order by v.host desc,v.coming_at nulls last,v.created_at limit 64`;
  // Someone may have the page open twice. The host is one person, and is here when any of theirs is.
  const hosts = rows.filter(({ host }) => host), host: SharedPerson = { id: 'host', name: viewer.signed || viewer.host ? owner.name : 'The host', picture: viewer.signed || viewer.host ? senderFace(owner.picture) : undefined, host: true, you: !!viewer.host, coming: true, here: hosts.some(({ here }) => here) };
  return [host, ...rows.filter((row) => !row.host).map((row) => ({ id: row.id, name: row.name ?? '', picture: guestPicture(row.picture), host: false, you: row.id === viewer.viewer_id, coming: row.coming, here: row.here }))];
}

/** Whoever has something to say in the party, by the name the others see. The host is one person, on whatever they have it open. */
export async function voices(viewer: Viewer): Promise<Map<string, { userId: string; username: string | null }>> {
  const rows = await getSql()<{ id: string; host: boolean; name: string | null; owner: string }[]>`
    select v.id,v.host,coalesce(v.name,${profile(getSql(), 'u')}) as name,${profile(getSql(), 'o')} as owner
    from share_viewers v join playback_shares s on s.id=v.share_id join users o on o.id=s.owner_id left join users u on u.id=v.user_id where v.share_id=${viewer.id}`;
  return new Map(rows.map(({ id, host, name, owner }) => [id, host ? { userId: 'host', username: viewer.signed ? owner : 'The host' } : { userId: id, username: name }]));
}

/** The page of the new interface is the only one that asks for this. */
function next(viewer: Viewer) {
  if (viewer.page !== 'next') throw new AppError(404, 'Endpoint not found.');
}
const name = v.pipe(v.string(), v.transform(plainLine), v.minLength(1), v.maxLength(guestNameLength));
const picture = v.pipe(v.string(), v.check((value) => !!guestPicture(value)));

/** A guest says who they are, and whether they will be there. */
export async function meetGuest(viewer: Viewer, input: unknown): Promise<SharedGuest> {
  next(viewer);
  const data = v.parse(v.strictObject({ name: v.optional(name), picture: v.optional(picture), coming: v.optional(v.boolean()) }), input);
  if (viewer.host) throw new AppError(400, 'You are the host.');
  if (data.coming !== undefined && !viewer.together) throw new AppError(400, 'This link is not for watching together.');
  const db = getSql();
  const [row] = await db<{ name: string | null; coming: boolean; first: boolean }[]>`
    with before as (select id,coming_at from share_viewers where id=${viewer.viewer_id} for update)
    update share_viewers v set name=coalesce(${data.name ?? null},v.name),picture=coalesce(${data.picture ?? null},v.picture),
      coming_at=case when ${data.coming ?? null}::boolean is null then v.coming_at when ${data.coming ?? false}::boolean then coalesce(v.coming_at,now()) end
    from before where v.id=before.id and v.removed_at is null
    returning coalesce(v.name,(select ${profile(db, 'u')} from users u where u.id=v.user_id)) as name,v.coming_at is not null as coming,before.coming_at is null as first`;
  if (data.coming && !row?.name) {
    await db`update share_viewers set coming_at=null where id=${viewer.viewer_id}`;
    throw new AppError(400, 'Say who you are first.');
  }
  if (data.coming && row!.first) await tell(viewer, row!.name!, 'coming', `${row!.name} will be there`);
  return guestState(viewer);
}

/** Sent once. The owner hears it, and what they gave it themselves comes back with the answer. */
export async function answerShare(viewer: Viewer, input: unknown): Promise<SharedGuest> {
  next(viewer);
  const data = v.parse(v.strictObject({
    stars: v.optional(v.pipe(v.number(), v.minValue(0), v.maxValue(5), v.multipleOf(0.5)), 0),
    felt: v.optional(v.picklist(feltSigns)), words: v.optional(v.pipe(v.string(), v.trim(), v.maxLength(guestWordsLength))), name: v.optional(name), picture: v.optional(picture),
  }), input);
  if (viewer.host) throw new AppError(400, 'This is your own link.');
  if (!data.stars && !data.felt && !data.words) throw new AppError(400, 'Give it stars, a reaction or a few words.');
  const db = getSql();
  const [row] = await db<{ name: string | null }[]>`update share_viewers v set stars=${data.stars || null},felt=${data.felt ?? null},words=${data.words || null},name=coalesce(${data.name ?? null},v.name),picture=coalesce(${data.picture ?? null},v.picture),answered_at=now()
    where v.id=${viewer.viewer_id} and v.answered_at is null returning coalesce(v.name,(select ${profile(db, 'u')} from users u where u.id=v.user_id)) as name`;
  if (!row) throw new AppError(409, 'You answered already.');
  const who = row.name ?? 'Someone';
  await tell(viewer, who, 'answer', answerTitle(who, data), data.words);
  return guestState(viewer);
}

async function tell(viewer: Viewer, who: string, what: 'coming' | 'answer', title: string, words?: string) {
  const [face] = await getSql()<Profile[]>`select v.name,coalesce(v.picture,u.settings#>>'{profile,avatar}') as picture from share_viewers v left join users u on u.id=v.user_id where v.id=${viewer.viewer_id}`;
  await notify({
    userId: viewer.owner_id, kind: 'shared-link', title, body: words, sourceKey: `shared-link:${what}:${viewer.viewer_id}`,
    data: { guest: { name: who, picture: guestPicture(face?.picture) ?? null }, subjectId: viewer.id, workId: viewer.work_id, destination: what === 'coming' ? `${nextSharePage}?id=${viewer.id}` : `/media/${viewer.work_id}` },
  });
}

/** The sender's own upload, for whoever holds their link, and only while they show who they are. */
export async function senderPicture(viewer: Viewer) {
  const [owner] = await getSql()<{ picture: string | null }[]>`select settings#>>'{profile,avatar}' as picture from users where id=${viewer.owner_id}`;
  const hash = /^\/api\/v1\/profile\/avatar\/[^/]+\/([0-9a-f]{64})$/.exec(owner?.picture ?? '')?.[1];
  if (viewer.page !== 'next' || !hash || !viewer.signed && !viewer.host) throw new AppError(404, 'This picture is not here.');
  return streamAvatar(viewer.owner_id, hash, null, { ownerId: viewer.owner_id, choosing: false });
}

/** A friend who opens it signed in gets it as any title a friend sends: once, as a note, and in Activity. */
export async function tellFriend(ownerId: string, userId: string, workId: string, shareId: string, viewerId: string) {
  const db = getSql();
  const [friend] = await db`select f.id from friendships f where f.state='accepted' and f.user_a=least(${ownerId}::uuid,${userId}::uuid) and f.user_b=greatest(${ownerId}::uuid,${userId}::uuid)
    and not exists(select 1 from share_viewers v where v.share_id=${shareId} and v.user_id=${userId} and v.id<>${viewerId})`;
  if (!friend) return;
  const [mine, theirs] = await Promise.all([getFeatureConfig(ownerId), getFeatureConfig(userId)]);
  if (!mine.features.social || !theirs.features.social) return;
  await recommend(ownerId, { recipientId: userId, workId });
}
