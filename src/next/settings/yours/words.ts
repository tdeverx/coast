// The words round your account that depend on something: when a link or a key ends, and which keys still work.
import { passwordRequirements } from '#lib/auth/registration.js';
import { apiScopes, type ApiScope } from '#lib/public-api.js';
import * as v from 'valibot';

/** `Until 20:15` today, and the day with it on any other. A key lasts for days, so there the time says nothing. */
export function until(at: string | Date, { days = false, now = new Date() }: { days?: boolean; now?: Date } = {}) {
  const end = new Date(at), time = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(end), day = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'long', ...(end.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }) }).format(end);
  return `Until ${days ? day : end.toDateString() === now.toDateString() ? time : `${day}, ${time}`}`;
}

/** A key an app has, as `GET settings/tokens` gives it. */
export type Key = { id: string; name: string; scopes: ApiScope[]; expiresAt: string; revokedAt: string | null };
/** The ones that still open something. */
export const works = (keys: Key[], now = Date.now()) => keys.filter(({ revokedAt, expiresAt }) => !revokedAt && new Date(expiresAt).getTime() > now);
export const does = ({ scopes, expiresAt }: Key) => `${scopes.length} of ${apiScopes.length} things, ${until(expiresAt, { days: true }).replace('Until', 'until')}`;

/** What a password has to be, each met or not. The same rules Coast holds it to. */
const names = ['8 letters or more', 'A capital letter', 'A small letter', 'A sign, like ! or ?'];
export const rules = (password: string) => passwordRequirements.map(({ schema }, i) => ({ label: names[i]!, met: v.is(schema, password) }));
