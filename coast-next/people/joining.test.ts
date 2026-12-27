import { expect, test } from 'bun:test';
import * as v from 'valibot';
import { inviteBatchLimit, inviteCode, inviteDraftSchema, inviteLabel } from '../../src/lib/auth/invites';
import { accounts, everything, failed, funnel, limits, linkOf, met, passwordRules, pick, renewed, statusOf, usernameRules, type Invite } from './joining';

const invite = (more: Partial<Invite> = {}): Invite => ({ id: 'one', name: 'One', group: 'friends', account: 'coast', member: '', used: 0, of: 3, until: 'Sunday', by: 'morgan', joined: [], ...more });

test('the kinds of invite are the ones Coast has today', () => {
  expect(accounts.map(({ value }) => value).sort()).toEqual([...inviteDraftSchema.entries.account.wrapped.options].sort());
});
test('no more links, people or days than Coast takes today', () => {
  expect(limits.links).toBe(inviteBatchLimit);
  expect(v.safeParse(inviteLabel, 'x'.repeat(limits.label)).success).toBe(true);
  expect(v.safeParse(inviteLabel, 'x'.repeat(limits.label + 1)).success).toBe(false);
  const days = inviteDraftSchema.entries.membershipDays;
  expect([v.safeParse(days, limits.memberDays).success, v.safeParse(days, limits.memberDays + 1).success]).toEqual([true, false]);
});
test('a link looks like one of Coast’s', () => {
  expect(v.safeParse(inviteCode, linkOf().split('#invite=')[1]).success).toBe(true);
});
test('taken back counts before used up, and used up before ran out', () => {
  expect(statusOf(invite())).toBe('open');
  expect(statusOf(invite({ over: true }))).toBe('over');
  expect(statusOf(invite({ over: true, used: 3 }))).toBe('used');
  expect(statusOf(invite({ over: true, used: 3, back: true }))).toBe('back');
});
test('it shows the ones asked for', () => {
  const all = [invite({ id: 'a', soon: true }), invite({ id: 'b', by: 'rowan', group: 'family' }), invite({ id: 'c', used: 3, soon: true, joined: [{ name: 'Noor', state: 'failed' }] }), invite({ id: 'd', back: true })];
  const ids = (which: Partial<typeof everything>) => pick(all, { ...everything, ...which }).map(({ id }) => id);
  expect(ids({})).toEqual(['a', 'b', 'c', 'd']);
  expect(ids({ status: 'open' })).toEqual(['a', 'b']);
  expect(ids({ status: 'failed' })).toEqual(['c']);
  expect(ids({ by: 'rowan' })).toEqual(['b']);
  expect(ids({ group: 'friends', status: 'back' })).toEqual(['d']);
  expect(ids({ soon: true })).toEqual(['a']);
  expect(failed(all[2])).toBe(true);
});
test('it counts what came of them', () => {
  expect(funnel([invite({ joined: [{ name: 'A', state: 'ready' }, { name: 'B', state: 'failed' }] }), invite({ joined: [{ name: 'C', state: 'setting' }] })])).toEqual({ sent: 2, joined: 3, ready: 1, failed: 1 });
});
test('a new link stops the old one and is good for what was left', () => {
  const [old, next] = renewed(invite({ used: 2, of: 5, joined: [{ name: 'A', state: 'ready' }] }), 'two');
  expect([statusOf(old), old.id, old.used, next.id, next.used, next.of, next.joined, statusOf(next)]).toEqual(['back', 'two', 2, 'one', 0, 3, [], 'open']);
});
test('a username and a password are held to Coast’s own rules', () => {
  expect(met(usernameRules('ada'))).toBe(true);
  expect(met(usernameRules(' ada '))).toBe(true);
  expect([met(usernameRules('ab')), met(usernameRules('-ada')), met(usernameRules('ada lovelace'))]).toEqual([false, false, false]);
  expect(met(passwordRules('Harbour-9'))).toBe(true);
  expect([met(passwordRules('harbour-9')), met(passwordRules('Harbour9')), met(passwordRules('Hb-9'))]).toEqual([false, false, false]);
});
