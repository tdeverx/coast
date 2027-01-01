// Signing in with Discord, for whoever linked their account and turned it on. It never makes an account, and one that isn't linked opens nothing.
import type { RequestEvent } from '@sveltejs/kit';
import { backFromDiscord, codeOf, leaveForDiscord, linkDiscord, meet } from '#lib/providers/discord/connection.server.js';
import { DiscordGone } from '#lib/providers/discord/api.server.js';
import { notLinkedBy } from '#lib/providers/discord/callback.js';
import { getSql } from '../db';
import { AppError } from '../security/errors';
import { classifyFailure, logDiagnostic } from '../diagnostics';
import { forgetGates } from './gate.server';
import { checkLoginRate } from './index';
import { open, ownPath } from './sign-in.server';
import { visitorOf } from './visitor.server';

type From = Pick<RequestEvent, 'cookies' | 'request' | 'url' | 'getClientAddress' | 'locals'>;
/** The Discord app people sign in through: only there once someone turned it on. */
export async function signsInByDiscord(): Promise<string | undefined> {
  const [row] = await getSql()<{ id: string }[]>`select i.id from provider_instances i where i.provider = 'discord' and i.enabled and i.credentials is not null
    and exists (select 1 from provider_connections c where c.instance_id = i.id and c.status = 'connected' and c.settings->>'signsIn' = 'true') order by i.created_at, i.id limit 1`;
  return row?.id;
}
export async function askDiscord(from: From, next: string | null) {
  checkLoginRate(`discord:${from.getClientAddress()}`, 30);
  const instanceId = await signsInByDiscord();
  if (!instanceId) throw new AppError(409, 'Nobody signs in with Discord here.');
  return leaveForDiscord(from, instanceId, { next: ownPath(next, from.url) });
}

/** What the page where people sign in says when it did not work. */
const said = {
  no: 'You stopped at Discord.', over: 'That took too long. Try again.', busy: 'Discord didn’t answer. Try again in a moment.', closed: 'This account can’t sign in.',
  unlinked: 'That Discord account opens nothing here. Sign in another way, link it under Your accounts and turn on signing in with it.',
};
export const discordSaid = (code: string | null) => (code && Object.hasOwn(said, code) ? said[code as keyof typeof said] : null);
const door = (code: keyof typeof said, next?: string | null) => `/login?${new URLSearchParams({ discord: code, ...(next ? { next } : {}) })}`;

/** Back from Discord, to link an account or to come in. Says where they go. */
export async function landDiscord(event: From): Promise<string> {
  const { url, locals } = event, trip = await backFromDiscord(event), code = codeOf(url);
  if (trip?.why === 'link') {
    if (!locals.user || locals.user.id !== trip.userId || locals.home?.choosing || locals.home?.sessionId !== trip.sessionId) throw new AppError(403, 'This was started from another account. Start linking again.');
    const back = `/settings/connections?service=${trip.instanceId}`;
    if (!code) return `${back}&discord=${notLinkedBy(url.searchParams)}`;
    await linkDiscord(locals.user.id, trip, code);
    return back;
  }
  if (!trip) { if (locals.user) throw new AppError(410, 'That took too long, or it began in another browser. Start again.'); return door('over'); }
  if (!code) return door('no', trip.next);
  checkLoginRate(`discord-back:${event.getClientAddress()}`, 30);
  let id: string;
  // The key it came with is left to run out. Taking it back would take the one that shows their status along.
  try { ({ who: { id } } = await meet(trip, code)); }
  catch (cause) {
    logDiagnostic('warn', 'application.failed', { operation: 'security', failure: classifyFailure(cause) });
    return door(cause instanceof DiscordGone ? 'over' : 'busy', trip.next);
  }
  const [mine] = await getSql()<{ userId: string }[]>`select user_id as "userId" from provider_connections where instance_id = ${trip.instanceId} and external_user_id = ${id} and status = 'connected' and settings->>'signsIn' = 'true'`;
  if (!mine) return door('unlinked', trip.next);
  try { const { to } = await open(event, mine.userId, visitorOf(event), 'discord', trip.next ?? null); forgetGates(); return to; }
  catch (cause) { if (cause instanceof AppError && cause.status === 403) return door('closed', trip.next); throw cause; }
}
