import type { SQL } from 'bun';
import { getSql } from '../db';
import { hashShortCode } from '../security/credentials';
import { AppError } from '../security/errors';
import { hashToken, randomToken } from './index';

/**
 * What Coast asked and waits for the answer to. The browser that asked holds a token, so a code only works there, and
 * whoever reads a letter over someone's shoulder needs both. A link carries its own token and works in any browser.
 */
export type ChallengeKind = 'email' | 'step' | 'prove' | 'address' | 'app' | 'passkey' | 'passkey-prove' | 'passkey-new' | 'passkey-join' | 'scan' | 'discord';
export type Challenge = { id: string; userId: string | null; data: Record<string, unknown>; codeHash: string | null; expiresAt: Date };
/** How often one question takes a wrong answer. A new question starts over, but how many of those there are is limited too. */
const TRIES = 5;
const codeHashOf = (id: string, code: string) => hashShortCode('challenge', `${id}:${code}`);
export const sixDigits = () => {
  // Every number as likely as the next: what does not divide evenly is thrown away.
  for (;;) { const [n] = crypto.getRandomValues(new Uint32Array(1)); if (n < 4_294_000_000) return String(n % 1_000_000).padStart(6, '0'); }
};

/** `link` as text: the hash of what opens it from outside, for one that made its own. */
export async function ask(kind: ChallengeKind, { userId = null, data = {}, code = false, link = false, minutes = 10 }:
  { userId?: string | null; data?: Record<string, unknown>; code?: boolean; link?: boolean | string; minutes?: number } = {}) {
  const id = crypto.randomUUID(), token = randomToken(), digits = code ? sixDigits() : undefined, linkToken = link === true ? randomToken() : undefined;
  await getSql()`insert into sign_in_challenges(id, kind, user_id, token_hash, code_hash, link_hash, data, expires_at)
    values(${id}, ${kind}, ${userId}, ${await hashToken(token)}, ${digits ? await codeHashOf(id, digits) : null}, ${linkToken ? await hashToken(linkToken) : link || null},
      ${data}::jsonb, now() + ${minutes} * interval '1 minute')`;
  return { token, code: digits, link: linkToken };
}
/** Puts a fresh code on a question that is already open. The wrong answers so far still count. */
export async function askAgain(kind: ChallengeKind, token: string): Promise<{ userId: string | null; code: string }> {
  const [row] = await getSql()<{ id: string; userId: string | null }[]>`select id, user_id as "userId" from sign_in_challenges
    where token_hash = ${await hashToken(token)} and kind = ${kind} and expires_at > now() and attempts < ${TRIES}`;
  if (!row) throw over();
  const code = sixDigits();
  await getSql()`update sign_in_challenges set code_hash = ${await codeHashOf(row.id, code)} where id = ${row.id}`;
  return { userId: row.userId, code };
}
export const over = () => new AppError(410, 'That took too long, or there were too many tries. Start again.', 'challenge_over');
export const wrong = () => new AppError(400, 'That code doesn’t work.', 'code_wrong');

/**
 * Takes an answer. Each one counts before it is looked at, so asking many at once does not give more tries. The right
 * one ends the question, in the same transaction as what `then` does with it.
 */
export async function answer<T>(kind: ChallengeKind, token: string, right: (challenge: Challenge, sql: SQL) => Promise<boolean>, then: (challenge: Challenge, sql: SQL) => Promise<T>): Promise<T> {
  const tokenHash = await hashToken(token);
  const [open] = await getSql()<Challenge[]>`update sign_in_challenges set attempts = attempts + 1
    where token_hash = ${tokenHash} and kind = ${kind} and expires_at > now() and attempts < ${TRIES}
    returning id, user_id as "userId", data, code_hash as "codeHash", expires_at as "expiresAt"`;
  if (!open) throw over();
  return finish(open, right, then);
}
export const byCode = (code: string) => async ({ id, codeHash }: Challenge) => !!codeHash && codeHash === await codeHashOf(id, code);
/** The same, by the link out of the letter. Its token is long enough to need no counting. */
export async function answerLink<T>(kind: ChallengeKind, link: string, then: (challenge: Challenge, sql: SQL) => Promise<T>): Promise<T> {
  const [open] = await getSql()<Challenge[]>`select id, user_id as "userId", data, code_hash as "codeHash", expires_at as "expiresAt" from sign_in_challenges
    where link_hash = ${await hashToken(link)} and kind = ${kind} and expires_at > now()`;
  if (!open) throw over();
  return finish(open, async () => true, then);
}
async function finish<T>(open: Challenge, right: (challenge: Challenge, sql: SQL) => Promise<boolean>, then: (challenge: Challenge, sql: SQL) => Promise<T>): Promise<T> {
  return getSql().begin(async (sql) => {
    if (!open.userId && open.data.nobody === true) throw wrong();
    if (!await right(open, sql)) throw wrong();
    // Whoever takes it away has answered it. A second answer at the same moment finds nothing.
    const [taken] = await sql`delete from sign_in_challenges where id = ${open.id} returning id`;
    if (!taken) throw over();
    return then(open, sql);
  });
}
