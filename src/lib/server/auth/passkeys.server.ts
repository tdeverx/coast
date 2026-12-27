import * as v from 'valibot';
import type { SQL } from 'bun';
import { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse, type AuthenticationResponseJSON, type RegistrationResponseJSON, type WebAuthnCredential } from '@simplewebauthn/server';
import { describeDevice } from '#lib/auth/sign-in.js';
import { getSql } from '../db';
import { AppError } from '../security/errors';
import { siteOrigin } from '../security/site';
import { answer, ask, type Challenge } from './challenges.server';
import { change, keptOf, markProved, requireRoomForPasskey, token, type Asker } from './security.server';
import type { Visitor } from './index';

const id = v.pipe(v.string(), v.regex(/^[A-Za-z0-9_-]+$/), v.maxLength(2048)), bytes = v.pipe(v.string(), v.regex(/^[A-Za-z0-9_-]*$/), v.maxLength(100_000));
const common = { id, rawId: id, type: v.literal('public-key'), clientExtensionResults: v.optional(v.record(v.string(), v.unknown()), {}), authenticatorAttachment: v.optional(v.nullable(v.string())) };
const signedSchema = v.object({ ...common, response: v.object({ clientDataJSON: bytes, authenticatorData: bytes, signature: bytes, userHandle: v.optional(v.nullable(bytes)) }) });
const madeSchema = v.object({ ...common, response: v.object({ clientDataJSON: bytes, attestationObject: bytes, transports: v.optional(v.pipe(v.array(v.pipe(v.string(), v.maxLength(30))), v.maxLength(10))) }) });
export const signedAnswer = v.strictObject({ token, response: signedSchema });
export const madeAnswer = v.strictObject({ token, response: madeSchema });
export type Made = { id: string; key: string; counter: number; transports: string[]; host: string };

/** Where passkeys work: they belong to the name people open Coast at, and browsers only take them over https or on the machine itself. */
export function passkeyPlace(url: URL): { origin: string; host: string } | null {
  const site = siteOrigin() ?? url, bare = /^\d+(?:\.\d+){3}$|^\[/.test(site.hostname);
  if (bare || site.protocol !== 'https:' && site.hostname !== 'localhost') return null;
  return { origin: site.origin, host: site.hostname };
}
function placeOf(url: URL) {
  const place = passkeyPlace(url);
  if (!place) throw new AppError(409, 'Passkeys need Coast to be opened over https.', 'passkeys_unavailable');
  return place;
}
const wrongKey = () => new AppError(400, 'That passkey didn’t work.', 'passkey_wrong');
const challengeOf = (open: Challenge) => String(open.data.challenge);
const known = (transports: string[]) => transports as WebAuthnCredential['transports'];

// Using one.

async function askFor(kind: 'passkey' | 'passkey-prove', url: URL, userId: string | null, data: Record<string, unknown> = {}) {
  const { host } = placeOf(url);
  const keys = userId ? await getSql()<{ id: string; transports: string[] }[]>`select credential_id as id, transports from passkeys where user_id = ${userId} and host = ${host}` : [];
  if (userId && !keys.length) throw new AppError(409, 'This account has no passkey here.');
  const options = await generateAuthenticationOptions({ rpID: host, userVerification: 'required', allowCredentials: keys, timeout: 300_000 });
  return { token: (await ask(kind, { userId, data: { ...data, challenge: options.challenge } })).token, options };
}
/** The passkey an answer was signed with, once the signature is right. Whoever holds it also showed a face, a finger or a PIN. */
async function holderOf(sql: SQL, url: URL, open: Challenge, response: v.InferOutput<typeof signedSchema>): Promise<string | undefined> {
  const { origin, host } = placeOf(url);
  const [key] = await sql<{ id: string; userId: string; key: string; counter: string; transports: string[] }[]>`select id, user_id as "userId", public_key as key, counter, transports from passkeys
    where credential_id = ${response.id} and host = ${host} for update`;
  if (!key) return;
  const signed = await verifyAuthenticationResponse({
    response: response as AuthenticationResponseJSON, expectedChallenge: challengeOf(open), expectedOrigin: origin, expectedRPID: host, requireUserVerification: true,
    credential: { id: response.id, publicKey: new Uint8Array(Buffer.from(key.key, 'base64url')), counter: Number(key.counter), transports: known(key.transports) },
  }).catch(() => null);
  if (!signed?.verified) return;
  await sql`update passkeys set counter = ${signed.authenticationInfo.newCounter}, last_used_at = now() where id = ${key.id}`;
  return key.userId;
}
export const askPasskey = (url: URL) => askFor('passkey', url, null);
export async function whoByPasskey(url: URL, raw: unknown): Promise<string> {
  const input = v.parse(signedAnswer, raw);
  let holder: string | undefined;
  return answer('passkey', input.token, async (open, sql) => { holder = await holderOf(sql, url, open, input.response); if (!holder) throw wrongKey(); return true; }, async () => holder!);
}
export const askProofByPasskey = (asker: Asker, url: URL) => askFor('passkey-prove', url, asker.user.id, { sessionId: asker.sessionId });
export async function proveByPasskey(asker: Asker, url: URL, raw: unknown) {
  const input = v.parse(signedAnswer, raw);
  await answer('passkey-prove', input.token, async (open, sql) => {
    if (open.userId !== asker.user.id || open.data.sessionId !== asker.sessionId || await holderOf(sql, url, open, input.response) !== asker.user.id) throw wrongKey();
    return true;
  }, (_, sql) => markProved(asker, sql));
}

// Making one.

async function askNew(kind: 'passkey-new' | 'passkey-join', url: URL, who: { id: string; name: string; shown: string }, userId: string | null, data: Record<string, unknown> = {}) {
  const { host } = placeOf(url);
  const keys = userId ? await getSql()<{ id: string; transports: string[] }[]>`select credential_id as id, transports from passkeys where user_id = ${userId} and host = ${host}` : [];
  const options = await generateRegistrationOptions({
    rpName: 'Coast', rpID: host, userName: who.name, userDisplayName: who.shown, userID: new Uint8Array(Buffer.from(who.id)), excludeCredentials: keys, timeout: 300_000,
    // It has to say whose it is by itself, so nobody types a name first.
    authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
  });
  return { token: (await ask(kind, { userId, data: { ...data, challenge: options.challenge } })).token, options };
}
export async function verifyMade(url: URL, open: Challenge, response: v.InferOutput<typeof madeSchema>): Promise<Made> {
  const { origin, host } = placeOf(url);
  const made = await verifyRegistrationResponse({ response: response as RegistrationResponseJSON, expectedChallenge: challengeOf(open), expectedOrigin: origin, expectedRPID: host, requireUserVerification: true }).catch(() => null);
  if (!made?.verified) throw wrongKey();
  const { credential } = made.registrationInfo;
  return { id: credential.id, key: Buffer.from(credential.publicKey).toString('base64url'), counter: credential.counter, transports: response.response.transports ?? [], host };
}
export async function keepPasskey(sql: SQL, userId: string, made: Made, visitor: Visitor) {
  const [row] = await sql`insert into passkeys(user_id, credential_id, public_key, counter, transports, host, name)
    values(${userId}, ${made.id}, ${made.key}, ${made.counter}, ${made.transports}::jsonb, ${made.host}, ${describeDevice(visitor.agent).name}) on conflict(credential_id) do nothing returning id`;
  if (!row) throw new AppError(409, 'This passkey is already in use.');
}
export async function askNewPasskey(asker: Asker, url: URL) {
  return change(asker, async (_, kept) => {
    await requireRoomForPasskey(kept);
    return askNew('passkey-new', url, { id: asker.user.id, name: kept.name, shown: asker.user.settings.profile?.displayName || kept.name }, asker.user.id);
  });
}
export async function addPasskey(asker: Asker, url: URL, raw: unknown, visitor: Visitor) {
  const input = v.parse(madeAnswer, raw);
  let made: Made;
  await answer('passkey-new', input.token, async (open) => {
    if (open.userId !== asker.user.id) return false;
    made = await verifyMade(url, open, input.response);
    return true;
  }, async (_, sql) => {
    // The question was only asked after they said who they are, and it is short.
    await requireRoomForPasskey(await keptOf(sql, asker.user.id, true));
    await keepPasskey(sql, asker.user.id, made, visitor);
  });
}
/** For someone who is about to join. Their account gets the id the passkey was made for. */
export const askJoinPasskey = (url: URL, username: string, displayName: string) => {
  const userId = crypto.randomUUID();
  return askNew('passkey-join', url, { id: userId, name: username, shown: displayName }, null, { userId });
};
