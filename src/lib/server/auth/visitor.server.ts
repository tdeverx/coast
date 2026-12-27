import type { RequestEvent } from '@sveltejs/kit';
import { randomToken, type Visitor } from './index';

/** This browser's own random name. It stays after Log out, so Coast knows the browser when someone comes back. */
export const DEVICE_COOKIE = 'coast_device';
export function visitorOf({ cookies, request, url, getClientAddress }: Pick<RequestEvent, 'cookies' | 'request' | 'url' | 'getClientAddress'>): Visitor {
  const had = cookies.get(DEVICE_COOKIE), device = had && /^[A-Za-z0-9_-]{43}$/.test(had) ? had : randomToken();
  cookies.set(DEVICE_COOKIE, device, { path: '/', httpOnly: true, sameSite: 'lax', secure: url.protocol === 'https:', maxAge: 60 * 60 * 24 * 400 });
  return { device, agent: request.headers.get('user-agent'), address: getClientAddress() };
}
