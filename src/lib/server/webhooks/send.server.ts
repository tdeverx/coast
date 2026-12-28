// Brings one piece of news to one webhook, and says in plain words why that did not work. What the other side answers is never shown: it could be anything on the network of this server.
import { createHmac } from 'node:crypto';
import { getConfig } from '../config';
import { decryptCredential } from '../security/credentials';
import { AppError } from '../security/errors';
import { ProviderHttpError, secureProviderFetch } from '../security/provider-fetch';
import { retryAfterSeconds } from '../security/request-priority';
import { siteOrigin } from '../security/site';
import type { Format, News } from '#lib/webhooks/model.js';
import { addressOf, letterOf } from './formats';

export type Target = { format: Format; home: boolean; address: string; secret: string | null };
/** `never`: trying the same again would not help. `wait`: seconds the other side asked for. */
export class NotSent extends Error { constructor(message: string, readonly never = false, readonly wait?: number) { super(message); } }

/** Also for an address that was kept: what the server may connect to can have changed since. */
export async function checked({ format, home }: Pick<Target, 'format' | 'home'>, written: string): Promise<URL> {
  const { allowedProviderPorts, serverAllowlist } = await getConfig(), url = addressOf(format, written, home, allowedProviderPorts);
  if (format !== 'discord' && serverAllowlist.length && !serverAllowlist.some((entry) => entry === url.hostname || entry.replace(/\/$/, '') === url.origin)) throw new AppError(403, `This server only connects to certain servers. Add ${url.hostname} to Servers, under What may be connected.`);
  return url;
}
function reason(status: number): NotSent {
  const said = `It answered with an error (${status}).`;
  if (status === 401 || status === 403) return new NotSent('It didn’t take the key.', true);
  if (status === 404 || status === 410) return new NotSent('There is nothing at that address.', true);
  return new NotSent(said, status >= 400 && status < 500 && status !== 408 && status !== 429);
}
export async function send(target: Target, news: News, id: string, at = new Date()): Promise<void> {
  const url = await checked(target, await decryptCredential(target.address)), secret = target.secret ? await decryptCredential(target.secret) : null;
  const letter = letterOf(target.format, url, secret, news, { id, at, site: siteOrigin(), sign: (key, stamp, body) => createHmac('sha256', key).update(`${stamp}.${body}`).digest('hex') });
  let response: Response;
  try {
    response = await secureProviderFetch({ baseUrl: letter.url.origin, approved: true, allowPrivateNetwork: target.home, allowedPorts: [Number(letter.url.port || (letter.url.protocol === 'https:' ? 443 : 80))], timeoutMs: 10_000, queueTimeoutMs: 10_000, maxResponseBytes: 1024 ** 2 },
      `${letter.url.pathname}${letter.url.search}`, { method: 'POST', headers: letter.headers, body: letter.body });
  } catch (cause) {
    if (cause instanceof ProviderHttpError) throw new NotSent('It asked for a break. Try again in a moment.', false, cause.retryAfterSeconds ?? undefined);
    if (cause instanceof AppError && cause.status === 403) throw new NotSent(target.home ? 'Coast doesn’t send to that address.' : 'That address is on your own network. Turn that on to use it.', true);
    if (cause instanceof AppError && cause.status === 502) throw new NotSent('It sends Coast on to another address. Enter that one.', true);
    throw new NotSent('It didn’t answer.');
  }
  await response.body?.cancel();
  if (response.status === 429) throw new NotSent('It asked for a break. Try again in a moment.', false, retryAfterSeconds(response.headers.get('retry-after')) ?? undefined);
  if (!response.ok) throw reason(response.status);
}
