// The words of Security: when something was, how it was done, and what a device is. Pure, so it can be tested.
import type { IconName } from 'coastal';
import type { DeviceKind, SignInMethod } from '#lib/auth/sign-in.js';
import type { security } from '#lib/server/auth/security.server.js';

/** What the server hands over, as it arrives: a moment is text. */
type Sent<T> = T extends Date ? string : T extends (infer U)[] ? Sent<U>[] : T extends object ? { [K in keyof T]: Sent<T[K]> } : T;
export type View = Sent<Awaited<ReturnType<typeof security>>>;
export type Device = View['devices'][number];
export type Passkey = View['passkeys'][number];

const sameDay = (one: Date, other: Date) => one.toDateString() === other.toDateString();
/** `Now`, `Today, 02:14`, `Yesterday, 22:41`, `18 November`. */
export function moment(at: string | null, now = new Date()): string {
  if (!at) return 'Not yet';
  const then = new Date(at), ago = now.getTime() - then.getTime(), before = new Date(now);
  // by hand: a device says it is still there about once a minute
  if (ago < 120_000) return 'Now';
  before.setDate(now.getDate() - 1);
  const time = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(then);
  return sameDay(then, now) ? `Today, ${time}` : sameDay(then, before) ? `Yesterday, ${time}` : day(at, now);
}
export function day(at: string, now = new Date()): string {
  const then = new Date(at);
  return new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'long', ...(then.getFullYear() !== now.getFullYear() && { year: 'numeric' }) }).format(then);
}
/** In the middle of a sentence. The name of a month keeps its capital. */
export const inside = (words: string) => words.replace(/^(Now|Today|Yesterday|Not)\b/, (first) => first.toLowerCase());

export const pictured: Record<DeviceKind, IconName> = { computer: 'laptop', phone: 'phone', tablet: 'phone', tv: 'tv', unknown: 'globe' };
export const how: Record<SignInMethod, string> = { password: 'Password', email: 'Emailed code or link', passkey: 'Passkey', invite: 'Invite' };
export const password = ({ password: { has, changedAt } }: View, now?: Date) => (!has ? 'None' : changedAt ? `Since ${inside(moment(changedAt, now)).replace(/^now$/, 'today').replace(/,.*/, '')}` : 'Set');
/** The one that may not go, because nothing else lets them in. */
export const only = (view: View, way: 'byMail' | 'passkeys') => view.ways === 1 && (way === 'byMail' ? view.byMail : view.passkeys.length === 1);
/** Coast can reach them by email. */
export const reaches = ({ mail, confirmed, email }: View) => mail && confirmed && !!email;
/** Which ways there are to show that it's them. Without any, only an admin can help. */
export const proofs = (view: View) => ({ password: view.password.has, passkey: view.passkeysWork && view.passkeys.length > 0, email: reaches(view) });
