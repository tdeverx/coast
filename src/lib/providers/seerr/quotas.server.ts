// What someone may ask for in Seerr, read and set by Coast. Movies and seasons each have a limit of their own there, over their own
// number of days. Coast moves only the limits and never the days. What was set before Coast first changed it is kept, so it can go
// back. Seerr reads a limit of 0 as no limit at all, so nothing here ever takes one down to 0.
import * as v from 'valibot';
import type { getSql } from '#lib/server/db/index.js';
import { decryptCredential } from '#lib/server/security/credentials.js';
import { AppError } from '#lib/server/security/errors.js';
import { ProviderHttpError } from '#lib/server/security/provider-fetch.js';
import { getInstance, instanceTransport } from '#lib/providers/instances.server.js';
import { SeerrAdapter, SeerrPermission, seerrAllows, type SeerrLimits } from './adapter.server';

type Sql = ReturnType<typeof getSql>;
export type Kind = 'movie' | 'tv';
const both: Kind[] = ['movie', 'tv'];
/** How many, by kind. 0 is no limit. */
export type Counts = Record<Kind, number>;
/** What Coast last did to it, and because of what. */
export type Moved = { run: string; way: 'more' | 'less'; from: Counts; to: Counts; watched: number; of: number; at: string; /** Seerr has it too. */ done: boolean };
/** Before Coast changed anything: what stood on the account itself, null when it followed Seerr's own default, and what that came to. */
type Usual = { own: SeerrLimits; counts: Counts };
type Row = { usual: Usual | null; byHand: boolean; moved: Moved | null };
export type Quota = { counts: Counts; days: Counts; left: Record<Kind, number | null> };

/** The accounts someone has in Seerr. Only what is connected already: looking never makes an account. */
const accountsOf = (db: Sql, person: string) => db<{ instance: string; account: string; jellyfin: string }[]>`
  select i.id as instance, c.external_user_id as account, j.external_user_id as jellyfin from provider_connections c
  join provider_instances i on i.id = c.instance_id and i.provider = 'seerr' and i.enabled
  join provider_connections j on j.user_id = c.user_id and j.instance_id = i.linked_media_instance_id and j.status = 'connected'
  where c.user_id = ${person} and c.status = 'connected' and c.external_user_id is not null and j.external_user_id is not null order by c.created_at, i.id`;
type Account = Awaited<ReturnType<typeof accountsOf>>[number];

/** Seerr with Coast's own key, and the account checked against the Jellyfin account it belongs to. Changes nothing. */
async function at(one: Account) {
  const instance = await getInstance(one.instance, 'seerr');
  if (!instance.credentials) throw new AppError(409, 'Seerr is not configured.');
  const { apiKey } = v.parse(v.object({ apiKey: v.string() }), JSON.parse(await decryptCredential(instance.credentials)));
  const seerr = new SeerrAdapter(instanceTransport(instance), apiKey), user = await seerr.jellyfinUser(one.jellyfin);
  if (String(user.id) !== one.account) throw new AppError(409, 'Their Seerr account changed. Connect it again.');
  const quota = await seerr.quota(user.id), of = (pick: (kind: Kind) => number) => ({ movie: pick('movie'), tv: pick('tv') });
  return {
    seerr, id: user.id,
    // Whoever manages users in Seerr has no limit there, and Seerr's own first account can't be changed.
    free: user.id === 1 || seerrAllows(user.permissions, SeerrPermission.MANAGE_USERS),
    now: { counts: of((kind) => quota[kind].limit ?? 0), days: of((kind) => quota[kind].days ?? 0),
      left: { movie: quota.movie.limit ? quota.movie.remaining ?? 0 : null, tv: quota.tv.limit ? quota.tv.remaining ?? 0 : null } } satisfies Quota,
  };
}
const rowOf = async (db: Sql, person: string, instance: string): Promise<Row> =>
  (await db<Row[]>`select usual, by_hand as "byHand", moved from request_quotas where user_id = ${person} and instance_id = ${instance}`)[0] ?? { usual: null, byHand: false, moved: null };
/** Keeps how it was, once, before anything is changed. */
const keep = (db: Sql, person: string, instance: string, usual: Usual) => db`insert into request_quotas(user_id, instance_id, usual) values(${person}, ${instance}, ${JSON.stringify(usual)}::jsonb)
  on conflict (user_id, instance_id) do update set usual = coalesce(request_quotas.usual, excluded.usual), updated_at = now()`;
const same = (a: Counts, b: Counts) => both.every((kind) => a[kind] === b[kind]);
/** The most their home lets them have, for a managed profile. */
async function capOf(db: Sql, person: string, instance: string): Promise<Counts> {
  const [home] = await db<{ owner: string }[]>`select h.owner_id as owner from home_profiles h join users u on u.id = h.member_id and u.password_hash is null where h.member_id = ${person}`;
  const account = home && (await accountsOf(db, home.owner)).find((one) => one.instance === instance);
  if (!account) return { movie: 0, tv: 0 };
  const { free, now } = await at(account);
  return free ? { movie: 0, tv: 0 } : now.counts;
}
const least = (a: number, b: number) => (!a ? b : !b ? a : Math.min(a, b));

/** Seerr gets new limits. A home's managed profiles never have more than its owner, so the ones that went down with the owner come up again too, as far as they were. */
async function write(db: Sql, person: string, account: Account, from: Counts, to: Counts, set: () => Promise<void>) {
  const kids = await db<{ id: string }[]>`select u.id from home_profiles h join users u on u.id = h.member_id and u.password_hash is null where h.owner_id = ${person}`, up: (() => Promise<void>)[] = [];
  for (const { id } of kids) {
    const own = (await accountsOf(db, id)).find((one) => one.instance === account.instance);
    if (!own) continue;
    const { seerr, id: remote, free, now } = await at(own), row = await rowOf(db, id, account.instance);
    if (free || row.byHand) continue;
    const lowered = both.some((kind) => to[kind] && (!now.counts[kind] || now.counts[kind] > to[kind]));
    if (lowered && !row.usual) await keep(db, id, account.instance, { own: await seerr.limits(remote), counts: now.counts });
    if (!row.usual) continue;
    // Only what stood right at the owner's limit went down with it.
    const next = { ...now.counts };
    for (const kind of both) if (from[kind] && now.counts[kind] === from[kind] && (!to[kind] || to[kind] > from[kind])) next[kind] = least(to[kind], row.usual.counts[kind]);
    if (!same(next, now.counts)) up.push(() => seerr.setLimits(remote, next));
  }
  await set();
  for (const one of up) await one();
}

export type Move = { run: string; way: 'more' | 'less'; by: number; /** The most when it goes up, the least when it goes down. */ to: number; watched: number; of: number };
export type Outcome = { is: 'moved'; from: Counts; to: Counts; days: Counts } | { is: 'none' | 'free' | 'edge' | 'hand' };
/** One step up or down, within its limit. Someone who already stands past that limit is not pulled back to it. `tries` only says what it would do.
 * The same run never moves it twice: where it goes is kept before Seerr hears of it. */
export async function moveQuota(db: Sql, person: string, move: Move, tries = false): Promise<Outcome> {
  const accounts = await accountsOf(db, person), said: Outcome[] = [];
  if (!accounts.length) return { is: 'none' };
  if ((await db`select 1 from account_standing where user_id = ${person} and by_hand is not null`).length) return { is: 'hand' };
  for (const account of accounts) {
    const row = await rowOf(db, person, account.instance);
    if (row.byHand) { said.push({ is: 'hand' }); continue; }
    const { seerr, id, free, now } = await at(account);
    if (free || both.every((kind) => !now.counts[kind])) { said.push({ is: 'free' }); continue; }
    const begun = row.moved?.run === move.run ? row.moved : undefined, from = begun?.from ?? now.counts;
    let to = begun?.to;
    if (!to) {
      const cap = move.way === 'more' ? await capOf(db, person, account.instance) : { movie: 0, tv: 0 };
      const step = (kind: Kind) => (!from[kind] ? 0 : move.way === 'more' ? Math.max(from[kind], least(Math.min(from[kind] + move.by, move.to), cap[kind])) : Math.min(from[kind], Math.max(from[kind] - move.by, move.to, 1)));
      to = { movie: step('movie'), tv: step('tv') };
    }
    if (same(from, to)) { said.push({ is: 'edge' }); continue; }
    said.push({ is: 'moved', from, to, days: now.days });
    if (tries || begun?.done) continue;
    if (!row.usual) await keep(db, person, account.instance, { own: await seerr.limits(id), counts: now.counts });
    const moved: Moved = { run: move.run, way: move.way, from, to, watched: move.watched, of: move.of, at: new Date().toISOString(), done: false }, target = to;
    const put = (done: boolean) => db`update request_quotas set moved = ${JSON.stringify({ ...moved, done })}::jsonb, updated_at = now() where user_id = ${person} and instance_id = ${account.instance}`;
    await put(false);
    await write(db, person, account, from, target, () => seerr.setLimits(id, target));
    await put(true);
  }
  return said.find(({ is }) => is === 'moved') ?? said[0]!;
}
/** What someone may ask for now, from Seerr itself, and what Coast did to it. Nothing for who has no account there. */
export async function quotaOf(db: Sql, person: string) {
  const [account] = await accountsOf(db, person);
  if (!account) return null;
  const [{ free, now }, row] = await Promise.all([at(account), rowOf(db, person, account.instance)]);
  return { ...now, free, byHand: row.byHand, changed: !!row.usual, moved: !row.byHand && row.moved?.done ? row.moved : null };
}
/** Set by hand, which stands until it is given back. Then it is what it was before Coast changed it, and moves by itself again. */
export async function setQuota(db: Sql, person: string, to: Partial<Counts> | null) {
  const accounts = await accountsOf(db, person);
  if (!accounts.length) throw new AppError(409, 'They have no account in Seerr yet.');
  for (const account of accounts) {
    const { seerr, id, free, now } = await at(account), row = await rowOf(db, person, account.instance);
    if (free) throw new AppError(409, 'They have no limit in Seerr, because they manage users there.');
    if (to) {
      const cap = await capOf(db, person, account.instance), next = { ...now.counts, ...to };
      if (both.some((kind) => cap[kind] && (!next[kind] || next[kind] > cap[kind]))) throw new AppError(409, 'A managed profile can’t have more than the home it is in.');
      if (!row.usual) await keep(db, person, account.instance, { own: await seerr.limits(id), counts: now.counts });
      await write(db, person, account, now.counts, next, () => seerr.setLimits(id, to));
      await db`update request_quotas set by_hand = true, moved = null, updated_at = now() where user_id = ${person} and instance_id = ${account.instance}`;
    } else if (row.usual) {
      const { own, counts } = row.usual;
      await write(db, person, account, now.counts, counts, () => seerr.setLimits(id, own));
      await db`delete from request_quotas where user_id = ${person} and instance_id = ${account.instance}`;
    }
  }
}
/** Seerr could not be reached, or had no answer. It may well have one later. */
export const isAway = (cause: unknown) => !(cause instanceof AppError) && !(cause instanceof v.ValiError) && !(cause instanceof ProviderHttpError && cause.status >= 400 && cause.status < 500 && cause.status !== 429);
