import type { AuthenticatedSession } from './index.js';
import type { FeatureConfig } from '#lib/server/features.js';

/**
 * What the root asks about a signed-in request before anything else runs: who it is, whether Coast is set up, and what
 * the account may use. A page asks it for every picture and every read at once, so reads share one answer for a moment.
 *
 * It is only ever read for a request that changes nothing. Anything that changes something reads afresh, and forgets
 * every answer before and after it runs, so a sign-out, a suspension or a change of access counts for the next request
 * once the request that made it has ended. What changes without a request (hours that end, a membership that runs out,
 * another server process) counts `gateMs` after it was read at the latest. A handler's own checks of what an account may do are not kept here and read as before.
 */
export type Gate = { session: AuthenticatedSession; setup: { needsAccount: boolean; needsTmdb: boolean }; config: FeatureConfig };

export const gateMs = 5_000;
const most = 2_000, kept = new Map<string, { gate: Gate; until: number }>();
let round = 0;

/** The round an answer is read in. One that was read in an earlier round is not kept. */
export const gateRound = () => round;

export function forgetGates() {
  round += 1;
  kept.clear();
}

export function keptGate(token: string | undefined, now = Date.now()): Gate | undefined {
  if (!token) return undefined;
  const entry = kept.get(token);
  if (!entry) return undefined;
  if (entry.until <= now) { kept.delete(token); return undefined; }
  // Every request gets its own copy: a handler may write on what it is given.
  return structuredClone(entry.gate);
}

export function keepGate(token: string | undefined, read: number, gate: Gate, now = Date.now()) {
  // A renewed session carries its new token to the browser once, and that answer is not one to hand out again.
  if (!token || read !== round || gate.session.token || gate.session.home?.choosing || gate.setup.needsAccount || gate.setup.needsTmdb) return;
  if (kept.size >= most) kept.clear();
  kept.set(token, { gate: structuredClone(gate), until: Math.min(now + gateMs, gate.session.expiresAt.getTime()) });
}
