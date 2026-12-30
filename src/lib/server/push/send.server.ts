// Wakes one browser. The service that does it belongs to whoever made the browser, so it only gets a sealed id: no name, no title, nothing about what happened.
import * as v from 'valibot';
import { getDb } from '../db';
import { pushSubscriptions, systemSettings } from '../db/schema';
import { eq } from 'drizzle-orm';
import { decryptCredential, encryptCredential } from '../security/credentials';
import { AppError } from '../security/errors';
import { ProviderHttpError, secureProviderFetch } from '../security/provider-fetch';
import { retryAfterSeconds } from '../security/request-priority';
import { siteOrigin } from '../security/site';
import { bytesOf, newSigner, publicKeyOf, sealed, signature, type Signer } from './crypto.server';

/** The services of Chrome, Firefox, Safari and Edge. A browser names the address itself, and Coast sends to no other. */
const services = [/^fcm\.googleapis\.com$/, /^(?:[a-z0-9-]+\.)*push\.services\.mozilla\.com$/, /^(?:[a-z0-9-]+\.)*push\.apple\.com$/, /^(?:[a-z0-9-]+\.)*notify\.windows\.com$/];
export function serviceOf(endpoint: string): URL {
  let url: URL;
  try { url = new URL(endpoint); } catch { throw new AppError(400, 'Your browser gave an address Coast can’t use.'); }
  if (url.protocol !== 'https:' || url.port || url.username || url.password || url.hash || !services.some((one) => one.test(url.hostname))) throw new AppError(400, 'Coast doesn’t know the service your browser uses for this.');
  return url;
}
const base64 = (length: number) => v.pipe(v.string(), v.maxLength(200), v.regex(/^[A-Za-z0-9_-]+$/), v.check((text) => bytesOf(text).length === length));
export const targetSchema = v.object({ endpoint: v.pipe(v.string(), v.maxLength(2000)), keys: v.object({ p256dh: base64(65), auth: base64(16) }) }, 'Your browser gave an address Coast can’t use.');
export type Target = v.InferOutput<typeof targetSchema>;
export async function checkedTarget(input: unknown): Promise<Target> {
  const target = v.parse(targetSchema, input);
  serviceOf(target.endpoint);
  await publicKeyOf(target.keys.p256dh).catch(() => { throw new AppError(400, 'Your browser gave an address Coast can’t use.'); });
  return target;
}

/** Apple asks for an address of whoever sends, and takes none without https. */
export const pushes = () => siteOrigin()?.protocol === 'https:';
const KEY = 'push-signer';
let known: Promise<Signer> | undefined;
async function kept(): Promise<Signer> {
  const db = getDb(), read = async () => (await db.select().from(systemSettings).where(eq(systemSettings.key, KEY)))[0]?.value as Signer | undefined;
  const open = async (value: Signer | undefined) => value && { ...value, privateKey: await decryptCredential(value.privateKey) };
  const before = await read(), opened = await open(before).catch(() => undefined);
  if (opened) return opened;
  const fresh = await newSigner(), value = { ...fresh, privateKey: await encryptCredential(fresh.privateKey) };
  if (before) {
    // A backup that was put back without its key: what browsers were told to trust is gone, so they have to be asked again.
    await db.transaction(async (tx) => { await tx.delete(pushSubscriptions); await tx.update(systemSettings).set({ value }).where(eq(systemSettings.key, KEY)); });
    return fresh;
  }
  await db.insert(systemSettings).values({ key: KEY, value }).onConflictDoNothing();
  return (await open(await read()))!;
}
/** Made the first time someone asks, and the same from then on: a browser only listens to the one it was asked with. */
export const signer = () => known ??= kept().catch((cause) => { known = undefined; throw cause; });

/** One signature for each service for half a day: Apple turns away a server that signs anew every time. */
const signed = new Map<string, { until: number; header: string }>();
async function authorization(to: string) {
  const own = await signer(), now = Date.now(), before = signed.get(to + own.publicKey);
  if (before && before.until - now > 3_600_000) return before.header;
  const until = now + 12 * 3_600_000, header = await signature(own, to, siteOrigin()!.origin, new Date(until));
  signed.set(to + own.publicKey, { until, header });
  return header;
}

/** `gone`: that browser no longer listens. `wait`: seconds the service asked for. */
export class NotPushed extends Error { constructor(readonly gone = false, readonly wait?: number, readonly status?: number) { super('A browser could not be told.'); } }
/** Every message is as long as the longest, so its length doesn't say how much is new. by hand: 20 ids and what is around them */
const even = 820;
type Fetch = typeof secureProviderFetch;
export async function push({ endpoint, keys }: Target, message: object, { now, seconds }: { now: boolean; seconds: number }, load: Fetch = secureProviderFetch): Promise<void> {
  const url = serviceOf(endpoint), body = await sealed(JSON.stringify(message).padEnd(even), keys);
  let response: Response;
  try {
    response = await load({ baseUrl: url.origin, approved: true, allowedPorts: [443], timeoutMs: 10_000 }, `${url.pathname}${url.search}`, {
      method: 'POST', body, headers: { Authorization: await authorization(url.origin), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: String(seconds), Urgency: now ? 'high' : 'normal' },
    // Past the line others wait in: every browser is asked for itself, so one that is told to wait, or a service that is slow, holds up nobody else.
    }, { stream: true, maxBytes: 64 * 1024 });
  } catch (cause) { throw new NotPushed(false, cause instanceof ProviderHttpError ? cause.retryAfterSeconds ?? undefined : undefined); }
  await response.body?.cancel();
  if (!response.ok) throw new NotPushed(response.status === 404 || response.status === 410, retryAfterSeconds(response.headers.get('retry-after')) ?? undefined, response.status);
}
