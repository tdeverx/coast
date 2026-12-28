import * as v from 'valibot';
import { createTransport } from 'nodemailer';
import { emailSchema } from '#lib/auth/sign-in.js';
import { getSql } from '../db';
import { classifyFailure, diagnosticErrorCode, logDiagnostic } from '../diagnostics';
import { requireArea, type SessionUser } from '../auth';
import { decryptCredential, encryptCredential } from '../security/credentials';
import { AppError } from '../security/errors';
import { siteOrigin } from '../security/site';
import { letterParts, type Letter } from './letter';
import { testLetter } from './letters';
import { messageParts, type Message } from './pieces';

/** `none` is for a mail server on the same machine or network, which often has no certificate. */
export const mailSecurity = ['tls', 'starttls', 'none'] as const;
type Kept = { host: string; port: number; security: (typeof mailSecurity)[number]; username: string; password: string | null; from: string };
export type MailSettings = Omit<Kept, 'password'> & { hasPassword: boolean };

const settingsSchema = v.strictObject({
  host: v.pipe(v.string(), v.trim(), v.toLowerCase(), v.maxLength(253), v.regex(/^(?:[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?|\[[0-9a-f:]+\])$/, 'Enter the name of the mail server, without http.')),
  port: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(65535)),
  security: v.picklist(mailSecurity),
  username: v.optional(v.pipe(v.string(), v.trim(), v.maxLength(254)), ''),
  /** Left out, the one Coast has stays. A copied one easily brings a space along. */
  password: v.optional(v.pipe(v.string(), v.trim(), v.maxLength(1024))),
  from: emailSchema,
});
const WAIT_MS = 10_000, AGAIN_MS = [5_000, 30_000];

async function kept(): Promise<Kept | null> {
  const [row] = await getSql()<{ value: Kept }[]>`select value from system_settings where key = 'mail'`;
  return row?.value ?? null;
}
/** Whether this server can send letters at all. Everything that needs one is left out where it cannot. */
export async function mailReady(): Promise<boolean> {
  return !!siteOrigin() && !!await kept();
}

function transport(to: Kept, password: string | undefined) {
  return createTransport({
    host: to.host.replace(/^\[|\]$/g, ''), port: to.port, secure: to.security === 'tls', requireTLS: to.security === 'starttls', ignoreTLS: to.security === 'none',
    ...(to.username && { auth: { user: to.username, pass: password ?? '' } }),
    connectionTimeout: WAIT_MS, greetingTimeout: WAIT_MS, socketTimeout: WAIT_MS, disableFileAccess: true, disableUrlAccess: true,
  });
}
type Failed = { code?: string; response?: string; responseCode?: number };
const noted = (level: 'warn' | 'error', cause: unknown) => void logDiagnostic(level, 'application.failed', { operation: 'mail', failure: classifyFailure(cause), errorCode: diagnosticErrorCode(cause) });
/** Why a mail server would not have it, for the admin who is setting it up. What the server itself said comes along, because only it knows. */
export function refusal(cause: unknown, port: number): string {
  const { code, response } = (cause ?? {}) as Failed, said = response?.replace(/\s+/g, ' ').trim().slice(0, 240), its = said ? ` It said: ${said}` : '';
  switch (code) {
    case 'EAUTH': return `The mail server didn’t take the username or password. iCloud and Gmail want an app password, not the one you sign in with.${its}`;
    // Some refuse the sender only once they have the whole letter.
    case 'EENVELOPE': case 'EMESSAGE': return `The mail server didn’t take the letter. The address it’s sent from has to exist there first, on your own domain too.${its}`;
    case 'EDNS': case 'ENOTFOUND': return 'There is no mail server by that name.';
    case 'ETLS': return 'The mail server couldn’t keep the connection private this way. Try another one, with its own port.';
    default: return said ? `The mail server said no: ${said}` : `The mail server didn’t answer on port ${port}.`;
  }
}
const post = (settings: Kept, letter: Letter & { to: string }) => hand(settings, letter, letterParts(letter, siteOrigin()?.host));
async function hand(settings: Kept, { to, subject }: { to: string; subject: string }, parts: ReturnType<typeof letterParts>, headers: Record<string, string> = {}) {
  const password = settings.password ? await decryptCredential(settings.password) : undefined, mail = transport(settings, password);
  try {
    await mail.sendMail({ from: { name: 'Coast', address: settings.from }, to: { name: '', address: to }, subject, ...parts,
      headers: { 'Auto-Submitted': 'auto-generated', ...headers } });
  } finally { mail.close(); }
}

/** Where someone chooses which emails they get. */
const chooses = (origin: URL) => new URL('/settings/notifications', origin).href;
/**
 * Sends one of the emails someone chose. It throws what the mail server said, for the round that tries again.
 */
export async function mailMessage(to: string, message: Message): Promise<void> {
  const settings = await kept(), origin = siteOrigin();
  if (!settings || !origin) throw new AppError(409, 'This server can’t send email.', 'mail_unavailable');
  const choose = chooses(origin);
  // Mail apps put their own way out beside the sender. It leads to the same page, because a link alone must not change anything.
  await hand(settings, { to, subject: message.subject }, messageParts(message, { host: origin.host, choose }), { 'List-Unsubscribe': `<${choose}>` });
}
/** Whether the mail server is there and only wouldn't have this one, so the others still go. A number from 400 on says it is too much right now. */
export const onlyThisOne = (cause: unknown) => { const { code = '', responseCode = 0 } = (cause ?? {}) as Failed; return ['EENVELOPE', 'EMESSAGE'].includes(code) && responseCode >= 500; };

/** Sends a letter and says whether the mail server took it. For someone who waits for the answer. */
export async function sendMail(letter: Letter & { to: string }): Promise<void> {
  const settings = await kept();
  if (!settings || !siteOrigin()) throw new AppError(409, 'This server can’t send email.', 'mail_unavailable');
  try { await post(settings, letter); }
  catch (cause) {
    noted('warn', cause);
    throw new AppError(422, 'The mail server didn’t take the letter. Try again.', 'mail_failed');
  }
}
/**
 * Sends a letter without anyone waiting for it. Whoever asked must not learn from the time an answer takes, or from a
 * failure, whether there is an account. Tried three times; a restart forgets it, and people ask again.
 */
export function postMail(letter: Letter & { to: string }): void {
  void (async () => {
    for (let tries = 0; ; tries++) {
      try {
        const settings = await kept();
        if (settings && siteOrigin()) await post(settings, letter);
        return;
      } catch (cause) {
        if (tries >= AGAIN_MS.length) return noted('error', cause);
        await new Promise((done) => setTimeout(done, AGAIN_MS[tries]));
      }
    }
  })().catch(() => {});
}

/** The mail server as an admin sees it. The password never leaves Coast. */
export async function mailSettings(actor: SessionUser | null): Promise<{ settings: MailSettings | null; address: boolean }> {
  await requireArea(actor, 'server', 'view');
  const settings = await kept();
  if (!settings) return { settings: null, address: !!siteOrigin() };
  const { password, ...rest } = settings;
  return { settings: { ...rest, hasPassword: !!password }, address: !!siteOrigin() };
}
/** Keeps the mail server once it took a letter to whoever set it up, so what is kept is known to work. */
export async function saveMailSettings(actor: SessionUser | null, raw: unknown) {
  await requireArea(actor, 'server');
  const { to, ...input } = v.parse(v.strictObject({ ...settingsSchema.entries, to: emailSchema }), raw);
  if (!siteOrigin()) throw new AppError(409, 'Set ORIGIN to the address people open Coast at first. Letters carry links to it.', 'mail_no_origin');
  const before = await kept();
  // A password belongs to the server it was typed for. Another host never gets to see it.
  const same = !!before && before.host === input.host && before.username === input.username;
  if (input.password === undefined && input.username && !same) throw new AppError(400, 'Enter the password for this mail server.');
  const password = input.password === undefined ? (same ? before.password : null) : input.password ? await encryptCredential(input.password) : null;
  const next: Kept = { host: input.host, port: input.port, security: input.security, username: input.username, password, from: input.from };
  try { await post(next, { to, ...testLetter() }); }
  catch (cause) {
    noted('warn', cause);
    throw new AppError(422, refusal(cause, next.port), 'mail_failed');
  }
  await getSql()`insert into system_settings(key, value) values('mail', ${next}::jsonb) on conflict(key) do update set value = excluded.value, updated_at = now()`;
  return mailSettings(actor);
}
export async function removeMailSettings(actor: SessionUser | null) {
  await requireArea(actor, 'server');
  await getSql()`delete from system_settings where key = 'mail'`;
}
