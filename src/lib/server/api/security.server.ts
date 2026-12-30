import * as v from 'valibot';
import type { RequestEvent } from '@sveltejs/kit';
import { digitsSchema } from '#lib/auth/sign-in.js';
import { visitorOf } from '#lib/server/auth/visitor.server.js';
import { addPasskey, askNewPasskey, askProofByPasskey, passkeyPlace, proveByPasskey } from '#lib/server/auth/passkeys.server.js';
import * as own from '#lib/server/auth/security.server.js';
import { letScan, lookScan, refuseScan } from '#lib/server/auth/scan.server.js';
import { AppError } from '#lib/server/security/errors.js';
import { readJsonBody } from '#lib/server/security/request-body.js';

/** What decides how someone gets into their own account, and where they are signed in. Most of it asks who they are first. */
export async function handleSecurity(event: RequestEvent, path: string[]): Promise<Response> {
  const { request, url, locals } = event, asker = own.askerOf({ user: locals.user, home: locals.home }), [at = '', id = '', more = ''] = path, { method } = request;
  const view = async (more: object = {}) => Response.json({ ...more, security: await own.security(asker, !!passkeyPlace(url)) });
  if (path.length > 3) throw new AppError(404, 'Action not found.');
  if (method === 'GET' && !at) return view();
  if (method === 'DELETE' && path.length === 2 && at === 'passkeys') { await own.removePasskey(asker, id); return view(); }
  if (method === 'DELETE' && path.length === 2 && at === 'devices') { await own.signOutDevice(asker, id); return view(); }
  if (method !== 'POST') throw new AppError(404, 'Action not found.');
  const body = await readJsonBody(request, 256 * 1024);
  switch (path.join('/')) {
    case 'prove/password': await own.proveByPassword(asker, v.parse(v.strictObject({ password: v.pipe(v.string(), v.maxLength(128)) }), body).password, visitorOf(event)); return view();
    case 'prove/passkey': return Response.json(await askProofByPasskey(asker, url));
    case 'prove/passkey/answer': await proveByPasskey(asker, url, body); return view();
    case 'prove/email': return Response.json(await own.askProofByMail(asker));
    case 'prove/email/code': { const input = v.parse(v.strictObject({ token: own.token, code: digitsSchema }), body); await own.proveByMail(asker, input.token, input.code); return view(); }
    case 'email': return view(await own.changeEmail(asker, body, visitorOf(event)));
    case 'email/confirm': await own.confirmEmail(asker, body); return view();
    case 'password': await own.setPassword(asker, body); return view();
    case 'switches': return view(await own.setSwitches(asker, body));
    case 'app': return Response.json(await own.beginApp(asker));
    case 'app/confirm': return view(await own.finishApp(asker, body));
    case 'app/remove': await own.removeApp(asker); return view();
    case 'codes': return view(await own.freshCodes(asker));
    case 'passkeys': return Response.json(await askNewPasskey(asker, url));
    case 'passkeys/answer': await addPasskey(asker, url, body, visitorOf(event)); return view();
    case 'scan': return Response.json(await lookScan(asker, body));
    case 'scan/yes': await letScan(asker, body); return view();
    case 'scan/no': await refuseScan(asker, body); return Response.json({ ok: true });
    case 'devices/others': await own.signOutOthers(asker); return view();
  }
  if (at === 'passkeys' && !more) { await own.renamePasskey(asker, id, body); return view(); }
  if (at === 'devices' && more === 'settle') return view(await own.settleSignIn(asker, id, body));
  throw new AppError(404, 'Action not found.');
}
