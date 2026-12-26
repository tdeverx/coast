import { expect, test } from 'bun:test';
import { forgetGates, gateMs, gateRound, keepGate, keptGate, type Gate } from '../src/lib/server/auth/gate.server';

const gate = (more: Partial<Gate['session']> = {}, setup = { needsAccount: false, needsTmdb: false }): Gate => ({
  session: { user: { id: 'u', settings: { a: 1 } } as never, expiresAt: new Date(Date.now() + 60_000), ...more }, setup, config: { features: {} } as never,
});

test('an answer is shared for a moment and every request gets its own copy', () => {
  forgetGates();
  keepGate('t', gateRound(), gate(), 1_000);
  const one = keptGate('t', 1_001)!, two = keptGate('t', 1_002)!;
  expect(one.session.user.id).toBe('u');
  (one.session.user.settings as unknown as { a: number }).a = 2;
  expect((two.session.user.settings as unknown as { a: number }).a).toBe(1);
  expect((keptGate('t', 1_003)!.session.user.settings as unknown as { a: number }).a).toBe(1);
  expect(keptGate('t', 1_000 + gateMs)).toBeUndefined();
  expect(keptGate('other', 1_001)).toBeUndefined();
  expect(keptGate(undefined)).toBeUndefined();
});

test('forgetting counts at once, also for an answer that was read before the change', () => {
  forgetGates();
  const read = gateRound();
  keepGate('t', read, gate());
  expect(keptGate('t')).toBeDefined();
  forgetGates();
  expect(keptGate('t')).toBeUndefined();
  // A read that began before the change and ends after it must not bring the old answer back.
  keepGate('t', read, gate());
  expect(keptGate('t')).toBeUndefined();
  keepGate('t', gateRound(), gate());
  expect(keptGate('t')).toBeDefined();
});

test('an answer never outlives its session and special answers are not kept', () => {
  forgetGates();
  keepGate('t', gateRound(), gate({ expiresAt: new Date(2_000) }), 1_000);
  expect(keptGate('t', 1_999)).toBeDefined();
  expect(keptGate('t', 2_000)).toBeUndefined();
  forgetGates();
  keepGate('a', gateRound(), gate({ token: 'renewed' }));
  keepGate('b', gateRound(), gate({ home: { sessionId: 's', ownerId: 'u', profileId: null, choosing: true, ownerVerified: false } }));
  keepGate('c', gateRound(), gate({}, { needsAccount: false, needsTmdb: true }));
  keepGate('d', gateRound(), gate({}, { needsAccount: true, needsTmdb: false }));
  for (const token of ['a', 'b', 'c', 'd']) expect(keptGate(token)).toBeUndefined();
});
