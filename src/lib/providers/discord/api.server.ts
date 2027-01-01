// What Coast asks of Discord. Signing in is their documented way in. A status that comes from a server and not from an app on
// someone's computer is what their Social SDK uses, and stands in no guide of theirs: they can change it without a word.
import * as v from 'valibot';
import { AppError } from '#lib/server/security/errors.js';
import { ProviderHttpError, secureProviderFetch } from '#lib/server/security/provider-fetch.js';
import { retryAfterSeconds } from '#lib/server/security/request-priority.js';
import type { Activity } from './activity';

export const DISCORD_URL = 'https://discord.com';
export const discordAppSchema = v.object({ clientId: v.pipe(v.string(), v.trim(), v.regex(/^\d{15,22}$/)), clientSecret: v.pipe(v.string(), v.trim(), v.minLength(8), v.maxLength(200)) });
export type DiscordApp = v.InferOutput<typeof discordAppSchema>;
/** To know who it is, which is all that signing in needs, and for a status. */
export const signInScopes = 'identify', statusScope = 'sdk.social_layer_presence', linkScopes = `openid ${signInScopes} ${statusScope}`;

/** `wait`: seconds Discord asked for. */
type Answer = { status: number; body: Record<string, unknown>; wait: number | null };
async function ask(path: string, init: RequestInit): Promise<Answer> {
  let response: Response;
  try {
    response = await secureProviderFetch({ baseUrl: DISCORD_URL, provider: 'discord', approved: true, allowedPorts: [443], timeoutMs: 10_000, queueTimeoutMs: 15_000, maxResponseBytes: 256 * 1024 },
      `/api/v10${path}`, { ...init, headers: { accept: 'application/json', 'user-agent': 'Coast', ...init.headers } });
  } catch (cause) {
    // It asked for a break a moment ago, so nothing went out.
    if (cause instanceof ProviderHttpError) return { status: cause.status, body: {}, wait: cause.retryAfterSeconds };
    throw cause;
  }
  const text = await response.text().catch(() => '');
  let body: unknown;
  try { body = JSON.parse(text); } catch { /* Not every answer has something to read. */ }
  return { status: response.status, body: body && typeof body === 'object' && !Array.isArray(body) ? body as Record<string, unknown> : {}, wait: retryAfterSeconds(response.headers.get('retry-after')) };
}
const form = (app: DiscordApp, fields: Record<string, string>): RequestInit => ({
  method: 'POST', body: new URLSearchParams(fields).toString(),
  headers: { 'content-type': 'application/x-www-form-urlencoded', authorization: `Basic ${Buffer.from(`${app.clientId}:${app.clientSecret}`).toString('base64')}` },
});
const busy = () => new AppError(503, 'Discord didn’t answer. Try again in a moment.', 'discord_busy');

export async function verifyDiscordApp(app: DiscordApp) {
  const { status } = await ask('/oauth2/token', form(app, { grant_type: 'client_credentials', scope: 'identify' })).catch(() => { throw busy(); });
  if (status === 400 || status === 401) throw new AppError(403, 'Discord didn’t take this client ID and secret.');
  if (status !== 200) throw busy();
}

export const tokenSchema = v.object({ access_token: v.pipe(v.string(), v.minLength(1), v.maxLength(4096)), refresh_token: v.pipe(v.string(), v.minLength(1), v.maxLength(4096)), expires_in: v.number(), scope: v.optional(v.string(), '') });
/** `expires`: when, in milliseconds. */
export type DiscordTokens = { access: string; refresh: string; expires: number };
/** Discord says that this way in is over: someone took Coast off their account there, or a code was used before. */
export class DiscordGone extends Error {}
async function tokens(app: DiscordApp, fields: Record<string, string>): Promise<DiscordTokens & { scope: string }> {
  const { status, body } = await ask('/oauth2/token', form(app, fields)).catch(() => { throw busy(); });
  if (status === 400 && body.error === 'invalid_grant') throw new DiscordGone('invalid_grant');
  if (status === 400 || status === 401) throw new AppError(502, 'Discord didn’t take this server’s app. An admin can check it in Backstage.', 'discord_app');
  const read = v.safeParse(tokenSchema, body);
  if (status !== 200 || !read.success) throw busy();
  const { access_token: access, refresh_token: refresh, expires_in, scope } = read.output;
  return { access, refresh, expires: Date.now() + expires_in * 1000, scope };
}
export const tradeCode = (app: DiscordApp, code: string, verifier: string, redirect: string) => tokens(app, { grant_type: 'authorization_code', code, code_verifier: verifier, redirect_uri: redirect });
export const refreshTokens = (app: DiscordApp, refresh: string) => tokens(app, { grant_type: 'refresh_token', refresh_token: refresh });
/** Takes back everything this person gave Coast at Discord, not only this one token. */
export const revoke = async (app: DiscordApp, token: string) => { await ask('/oauth2/token/revoke', form(app, { token })); };

export async function whoAtDiscord(access: string): Promise<{ id: string; name: string }> {
  const { status, body } = await ask('/users/@me', { headers: { authorization: `Bearer ${access}` } }).catch(() => { throw busy(); });
  const read = v.safeParse(v.object({ id: v.pipe(v.string(), v.regex(/^\d{15,22}$/)), username: v.pipe(v.string(), v.minLength(1), v.maxLength(100)) }), body);
  if (status !== 200 || !read.success) throw busy();
  return { id: read.output.id, name: read.output.username };
}

/** `gone`: the token of the person is no longer good. `no`: Discord won't have it like this. `later`: it asked for a break or had trouble. */
export type Put = { is: 'up'; token: string } | { is: 'gone' | 'no' } | { is: 'later'; wait: number | null };
export async function putStatus(access: string, activity: Activity, token: string | null): Promise<Put> {
  const { status, body, wait } = await ask('/users/@me/headless-sessions', { method: 'POST', headers: { authorization: `Bearer ${access}`, 'content-type': 'application/json' }, body: JSON.stringify({ activities: [activity], ...(token ? { token } : {}) }) });
  // It still has to get to know the app, and says in milliseconds how long that takes.
  if (status === 202) return { is: 'later', wait: typeof body.retry_after === 'number' ? body.retry_after / 1000 : null };
  if (status >= 200 && status < 300) return typeof body.token === 'string' && body.token ? { is: 'up', token: body.token } : { is: 'later', wait: null };
  if (status === 401) return { is: 'gone' };
  if (status === 429) return { is: 'later', wait: wait ?? (typeof body.retry_after === 'number' ? body.retry_after : null) };
  return status >= 400 && status < 500 ? { is: 'no' } : { is: 'later', wait: null };
}
/** Has Discord keep a picture for a while. Meant for what apps inside Discord share, and open to every app. */
export async function putPicture(app: string, access: string, picture: Uint8Array): Promise<{ is: 'up'; url: string } | { is: 'no' | 'later' }> {
  const file = new FormData();
  file.set('file', new Blob([new Uint8Array(picture)], { type: 'image/jpeg' }), 'picture.jpg');
  const { status, body } = await ask(`/applications/${app}/attachment`, { method: 'POST', headers: { authorization: `Bearer ${access}` }, body: file });
  // A person's token that ran out is renewed with their status, and then this is asked again.
  if (status === 401 || status === 429 || status >= 500) return { is: 'later' };
  // by hand: what Discord takes for the picture of a status at the most
  const url = (body.attachment as { url?: unknown } | undefined)?.url;
  return status < 300 && typeof url === 'string' && url.length <= 313 && /^https:\/\/(?:cdn\.discordapp\.com|media\.discordapp\.net)\//.test(url) ? { is: 'up', url } : { is: 'no' };
}
/** One that is not there any more is down too. */
export async function dropStatus(access: string, token: string): Promise<boolean> {
  const { status } = await ask('/users/@me/headless-sessions/delete', { method: 'POST', headers: { authorization: `Bearer ${access}`, 'content-type': 'application/json' }, body: JSON.stringify({ token }) });
  return status >= 200 && status < 300 || status === 404 || status === 400;
}
