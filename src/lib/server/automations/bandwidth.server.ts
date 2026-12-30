// Shares the bandwidth among everyone who watches, when an automation says so. Each stream keeps its part on its session: a new one
// starts under it, and one that plays already hears in its next progress report that its part changed, and changes when the automation
// lets it. Nothing here waits for a player, and one that can't change goes on as it was.
import { BlockList, isIP } from 'node:net';
import { fits, share, sharers, type Stream } from '#lib/automations/share.js';
import type { Automation } from '#lib/automations/ready.js';
import type { Step } from '#lib/automations/steps.js';
import { minimumSharedBitrate } from '#lib/sharing/policy.js';
import { getSql } from '../db';
import { AppError } from '../security/errors';
import { sharesWith, sharing } from './engine.server';

type Sql = ReturnType<typeof getSql>;
type Row = { id: string; person: string; title: string; wants: number | null; has: number | null; now: number; standing: string | null; home: boolean; link: boolean; fixed: boolean; gets: number | null };
/** Whoever is about to start, or to go on with a stream in another quality. */
export type Joining = { person: string; title: string; wants: number; home: boolean; /** They watch already, so they never wait. */ on: boolean };
const minute = 60_000, mega = 1_000_000;

const near = new BlockList();
for (const [net, bits, kind] of [['10.0.0.0', 8, 'ipv4'], ['172.16.0.0', 12, 'ipv4'], ['192.168.0.0', 16, 'ipv4'], ['127.0.0.0', 8, 'ipv4'], ['169.254.0.0', 16, 'ipv4'], ['fc00::', 7, 'ipv6'], ['fe80::', 10, 'ipv6'], ['::1', 128, 'ipv6']] as const) near.addSubnet(net, bits, kind);
const isNear = (raw: string) => {
  const address = raw.trim().replace(/^::ffff:(?=\d+\.)/i, ''), version = isIP(address);
  return version > 0 && near.check(address, version === 6 ? 'ipv6' : 'ipv4');
};
/** Whether a request comes from the network Coast is in. Anything a proxy says about an address outside of it counts as from outside. */
export function atHome(address: string, headers: Headers): boolean {
  const passed = ['x-forwarded-for', 'x-real-ip', 'cf-connecting-ip'].flatMap((name) => headers.get(name)?.split(',') ?? []);
  // Nobody writes the newer header the same way, so with it only the plain ones are believed.
  for (const one of headers.get('forwarded')?.matchAll(/for="?\[?([^\]",;]+)/gi) ?? []) passed.push(one[1].replace(/^([\d.]+):\d+$/, '$1'));
  return [address, ...passed].every(isNear);
}

/** Everyone who watches now, with the part an automation gives them. Nothing for whoever it doesn't limit. */
export async function divide(auto: Automation, db: Sql = getSql(), now = new Date(), joining?: Joining): Promise<Row[]> {
  const rows = await db<Row[]>`select p.id, p.user_id as person, p.media_id as title, p.wanted_bitrate::float8 as wants, p.max_bitrate::float8 as has, p.at_home as home, p.share_id is not null as link,
      least(coalesce(p.wanted_bitrate, a.bitrate, 20000000), coalesce(p.max_bitrate, 2000000000))::float8 as now, coalesce(s.by_hand, s.level) as standing,
      p.wanted_bitrate is null or p.share_id is not null or exists(select 1 from synced_participants o join synced_rooms r on r.id = o.room_id where o.user_id = p.user_id and o.joined and r.ended_at is null) as fixed
    from playback_sessions p left join availability a on a.provider_item_id = p.provider_item_id and a.source_id = p.source_id and a.user_id = p.user_id and a.connection_id = p.connection_id
    left join account_standing s on s.user_id = p.user_id left join playback_sessions f on f.id = p.viewing_id
    where p.media_type = 'video' and p.expires_at > ${now} and (p.state in ('active', 'prepared') and p.updated_at > ${new Date(now.getTime() - 2 * minute)} or p.state = 'paused' and p.updated_at > ${new Date(now.getTime() - 10 * minute)})
    order by coalesce(f.created_at, p.created_at), p.id limit 200`;
  const all = rows.map((row) => ({ ...row, gets: null as number | null }));
  if (joining) {
    // One person plays one thing at a time, so their own stream makes room for the new one.
    const own = all.findIndex(({ person, link }) => person === joining.person && !link);
    const [level] = await db<{ standing: string | null }[]>`select coalesce(by_hand, level) as standing from account_standing where user_id = ${joining.person}`;
    const one: Row = { id: 'joining', person: joining.person, title: joining.title, wants: joining.wants, has: null, now: joining.wants, standing: level?.standing ?? null, home: joining.home, link: false, fixed: false, gets: null };
    if (own < 0) all.push(one); else if (joining.on) all[own] = one; else { all.splice(own, 1); all.push(one); }
  }
  const each: { row: Row; step?: Step }[] = [];
  for (const row of all) each.push({ row, step: row.fixed ? undefined : await sharesWith(auto, row, db, now) });
  // Whoever is at home takes nothing of the line to the outside.
  const out = each.filter(({ row, step }) => !row.home || (step ?? sharers(auto.steps)[0]).set.home === false);
  const inside = out.filter((one): one is { row: Row; step: Step } => !!one.step), used = out.reduce((sum, { row, step }) => sum + (step ? 0 : row.now / mega), 0);
  if (!inside.length) return all;
  // What everyone has together is one number, so it is read from the first. How much one gets at most is their own.
  const { set } = inside[0].step, least = +set.least;
  const gets = share(inside.map(({ row, step }) => ({ id: row.id, wants: Math.min(row.wants! / mega, Math.max(+step.set.most, least)), standing: row.standing ?? undefined })),
    { cap: Math.max(0, +set.cap - used), most: Infinity, least, split: `${set.split}`, full: `${set.full}` });
  for (const { row } of inside) {
    const mbps = gets.get(row.id)!;
    // Only someone new can wait. What plays already goes on with the least.
    row.gets = !mbps && row.id === 'joining' && !joining!.on ? 0 : Math.max(minimumSharedBitrate, Math.floor((mbps || Math.min(least, row.wants! / mega)) * 10 + 1e-6) * 100_000);
  }
  return all;
}

/** Whether streams may still have a part from an automation that is off by now. After a start nobody knows, so it is looked up once. */
let given = true;
/** Works everyone's part out again and keeps it on their streams. Without an automation that shares, nobody has one. */
export async function spread(db: Sql = getSql(), now = new Date()): Promise<Row[] | undefined> {
  const auto = await sharing(db);
  if (!auto) {
    if (given) await db`update playback_sessions set shared_bitrate = null where shared_bitrate is not null and state <> 'stopped'`;
    given = false;
    return undefined;
  }
  given = true;
  const all = await divide(auto, db, now);
  if (all.length) await db`update playback_sessions p set shared_bitrate = o.gets from unnest(${all.map(({ id }) => id)}::uuid[], ${all.map(({ gets }) => gets)}::int[]) as o(id, gets)
    where p.id = o.id and p.shared_bitrate is distinct from o.gets`;
  return all;
}
/** The part of someone who is about to start, or nothing when nothing limits them. When it is full and new ones wait, they hear that. */
export async function partFor(joining: Joining, db: Sql = getSql()): Promise<number | undefined> {
  const auto = await sharing(db);
  // Everyone in a party gets the same picture at the same time, so nobody in one is lowered or turned away.
  if (!auto || (await db`select 1 from synced_participants o join synced_rooms r on r.id = o.room_id where o.user_id = ${joining.person} and o.joined and r.ended_at is null limit 1`).length) return undefined;
  const part = (await divide(auto, db, new Date(), joining)).find(({ id }) => id === 'joining')?.gets;
  if (part === 0) throw new AppError(429, 'All the bandwidth is in use. Try again when someone stops watching.');
  return part ?? undefined;
}
/** When a stream should change for its part: right away, at the next pause or skip, or not at all. */
export async function changes(stream: Stream & { person: string; title: string }, db: Sql = getSql()): Promise<'now' | 'pause' | undefined> {
  if (fits(stream)) return undefined;
  const auto = await sharing(db), step = auto && await sharesWith(auto, stream, db, new Date());
  if (step?.set.when === 'when-it-starts') return undefined;
  return step?.set.when === 'right-away' ? 'now' : 'pause';
}
