// Signing in on a new device with one that is signed in already. The new one shows a code and waits, holding a token nobody else sees. Whoever is
// signed in reads the code with their phone, sees which device asks, says who they are, and lets it in. The code alone opens nothing.
import type { RequestEvent } from '@sveltejs/kit';
import { renderSVG } from 'uqr';
import * as v from 'valibot';
import { describeDevice, scanSchema, plainCode, type DeviceKind } from '#lib/auth/sign-in.js';
import { getSql } from '../db';
import { hashShortCode } from '../security/credentials';
import { AppError } from '../security/errors';
import { siteOrigin } from '../security/site';
import { ask, over } from './challenges.server';
import { checkLoginRate, hashToken } from './index';
import { change, requireOwn, token, type Asker } from './security.server';

/** How long a code is good for. The page asks for the next one by itself. by hand */
const minutes = 3;
const linkOf = (code: string) => hashShortCode('scan', code);
export type Scan = { token: string; code: string; picture: string };
export async function askScan({ request, url, getClientAddress }: Pick<RequestEvent, 'request' | 'url' | 'getClientAddress'>): Promise<Scan> {
  const address = getClientAddress(), code = plainCode(8);
  checkLoginRate(`scan:${address}`, 60);
  const asked = await ask('scan', { data: { ...describeDevice(request.headers.get('user-agent')), address }, link: await linkOf(code), minutes });
  // Behind the #, so it reaches no server's log.
  const link = new URL(`/settings/account#let=${code}`, siteOrigin() ?? url).href;
  return { token: asked.token, code, picture: `data:image/svg+xml,${encodeURIComponent(renderSVG(link, { border: 2 }))}` };
}
/** Whether someone let it in, and whom it is then. Asked over and over by the one that waits. */
export async function takeScan(raw: unknown): Promise<string | undefined> {
  const { token: asked } = v.parse(v.strictObject({ token }), raw), tokenHash = await hashToken(asked), db = getSql();
  const [open] = await db<{ userId: string | null }[]>`select user_id as "userId" from sign_in_challenges where token_hash = ${tokenHash} and kind = 'scan' and expires_at > now()`;
  if (!open) throw over();
  if (!open.userId) return undefined;
  // Whoever takes it away is the one that goes in, so two that ask at once don't both.
  // And only while the device that let it in is signed in itself: a password changed in between, or that one signed out, ends this too.
  const [taken] = await db<{ userId: string }[]>`delete from sign_in_challenges where token_hash = ${tokenHash} and kind = 'scan' and expires_at > now()
    and exists (select 1 from sessions s where s.id::text = data->>'by' and s.expires_at > now()) returning user_id as "userId"`;
  if (!taken) throw over();
  return taken.userId;
}

const codeSchema = v.strictObject({ code: scanSchema });
const gone = () => new AppError(410, 'That code ran out. Use the one the other device shows now.', 'challenge_over');
/** Which device shows this code. */
export async function lookScan(asker: Asker, raw: unknown): Promise<{ code: string; name: string; kind: DeviceKind; address: string | null }> {
  const { code } = v.parse(codeSchema, raw);
  await requireOwn(asker);
  checkLoginRate(`scan-look:${asker.user.id}`, 20);
  const [row] = await getSql()<{ data: { name: string; kind: DeviceKind; address: string | null } }[]>`select data from sign_in_challenges where link_hash = ${await linkOf(code)} and kind = 'scan' and user_id is null and expires_at > now()`;
  if (!row) throw gone();
  return { code, ...row.data };
}
/** Lets it in as them, once they showed who they are. The code is done with then. */
export async function letScan(asker: Asker, raw: unknown): Promise<void> {
  const { code } = v.parse(codeSchema, raw), linkHash = await linkOf(code);
  checkLoginRate(`scan-look:${asker.user.id}`, 20);
  await change(asker, async (db) => {
    const [row] = await db`update sign_in_challenges set user_id = ${asker.user.id}, link_hash = null, data = data || jsonb_build_object('by', ${asker.sessionId}::text) where link_hash = ${linkHash} and kind = 'scan' and user_id is null and expires_at > now() returning id`;
    if (!row) throw gone();
  });
}
/** It isn't theirs. The device that waits is told that its code is over. */
export async function refuseScan(asker: Asker, raw: unknown): Promise<void> {
  const { code } = v.parse(codeSchema, raw);
  await requireOwn(asker);
  checkLoginRate(`scan-look:${asker.user.id}`, 20);
  await getSql()`delete from sign_in_challenges where link_hash = ${await linkOf(code)} and kind = 'scan' and user_id is null`;
}
