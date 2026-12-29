import { expect, test } from 'bun:test';
import * as v from 'valibot';
import { emptyInviteDefaults, inviteBatchLimit, inviteDefaultsSchema, inviteDraftSchema, inviteLabel, type InviteDefaults } from '../src/lib/auth/invites';
import { jellyfinSettingsSchema, scheduleDays } from '../src/lib/auth/jellyfin-preset';
import { about, accounts, asks, blank, bodyOf, ends, everything, from, funnel, good, kinds, lastDay, limited, limits, memberFor, met, nameOf, passwordRules, statuses, statusLabel, takes, usernameRules, wentOf, why, within, type Form, type Group, type Invite } from '../src/next/people/joining';
import { asTime, clock, days, fresh, good as fits, isZone, most, ofTime, same, says, schedulesOf, sum, windowsOf, zoneHere, zones, type Schedule, type Window } from '../src/next/people/hours';
import { writeAs } from 'coastal/plain';

writeAs('en-GB');

const home = '11111111-1111-4111-8111-111111111111', away = '22222222-2222-4222-8222-222222222222', bare = '33333333-3333-4333-8333-333333333333', films = 'a'.repeat(32), series = 'b'.repeat(32);
const servers = [{ id: home, name: 'Home', authorityId: home }];
const invite = (more: Partial<Invite> = {}): Invite => ({ id: 'one', label: 'Cousins', presetName: 'Family', issuer: 'morgan', status: 'active', claimCount: 0, maxUses: 3, expiresAt: '2026-12-30T12:00:00Z', hasSetupFailure: false, ...more });
const group = (defaults: Partial<InviteDefaults> = {}): Group => ({ id: 'family', name: 'Family', serverId: defaults.account && defaults.account !== 'coast' ? home : null, defaults: v.parse(inviteDefaultsSchema, { ...emptyInviteDefaults, ...defaults }) });
const managed = (jellyfin: InviteDefaults['jellyfin'] = {}, more: Partial<InviteDefaults> = {}) => group({ account: 'managed', serverId: home, connectionId: home, folders: jellyfin.EnableAllFolders ? [] : [films], jellyfin, ...more });
const filled = (start: Group | undefined, change: Partial<Form> = {}): Form => ({ ...blank(servers), ...takes(start, servers), name: 'Cousins', ...change });
const taken = (body: ReturnType<typeof bodyOf>) => { const result = v.safeParse(inviteDraftSchema, JSON.parse(JSON.stringify('defaults' in body ? body.defaults : {}))); if (!result.success) throw new Error(result.issues[0].message); return result.output; };

test('the kinds of invite are the ones Coast has', () => {
  expect(accounts.map(({ value }) => value).sort()).toEqual([...inviteDraftSchema.entries.account.wrapped.options].sort());
});
test('no more links or days as a member than Coast takes, and no longer a name', () => {
  expect(limits.links).toBe(inviteBatchLimit);
  expect([limits.label, limits.label + 1].map((many) => v.safeParse(inviteLabel, 'x'.repeat(many)).success)).toEqual([true, false]);
  expect([limits.memberDays, limits.memberDays + 1].map((many) => v.safeParse(inviteDraftSchema.entries.membershipDays, many).success)).toEqual([true, false]);
  expect(['1', '20', '21', '0', '1.5', '', 'x'].map((text) => within(text, 20))).toEqual([true, true, false, false, false, false, false]);
});
test('an invite says what it is in a few words', () => {
  const now = new Date('2026-12-24T12:00:00Z');
  expect(about(invite(), now)).toBe('Family, until 30 December');
  expect(about(invite({ presetName: null, status: 'claimed' }), now)).toBe('No group, used up');
  expect(about(invite({ hasSetupFailure: true }), now)).toBe('Family, setup failed');
  expect([nameOf(invite()), nameOf(invite({ label: '' })), nameOf(invite({ label: '', presetName: null }))]).toEqual(['Cousins', 'Family', 'Invite']);
  expect((['active', 'claimed', 'expired', 'revoked'] as const).map((status) => [statusLabel({ status }), ends({ status })])).toEqual([['Open', 'Works until'], ['Used up', 'Was good until'], ['Ran out', 'Worked until'], ['Taken back', 'Was good until']]);
  expect([null, 1, 90].map(memberFor)).toEqual(['No end', '1 day', '90 days']);
  expect([lastDay(1, now), lastDay(7, now), lastDay(14, now)]).toEqual(['Tomorrow', '31 December', '7 January 2027']);
});
test('it asks Coast for the ones someone wants to see', () => {
  expect(asks(everything)).toBe('');
  expect(statuses.map(({ value }) => asks({ ...everything, status: value }))).toEqual(['', 'status=active', 'status=claimed', 'status=expired', 'status=revoked', 'status=setup-failed']);
  expect(asks({ status: 'all', by: 'morgan', group: home, soon: true }, away)).toBe(`status=active&issuer=morgan&preset=${home}&expiry=week&before=${away}`);
  expect(from([invite(), invite({ issuer: 'morgana' })], 'morgan')).toHaveLength(1);
});
test('it says how it went for whoever joined, and counts what came of them', () => {
  const claim = { userId: 'x', readyAt: null, provisioning: null, failed: false };
  expect([wentOf(claim), wentOf({ ...claim, readyAt: '2026-12-01' }), wentOf({ ...claim, provisioning: 'uncertain', failed: true }), wentOf({ ...claim, failed: true }), wentOf({ ...claim, userId: null })]).toEqual(['setting', 'ready', 'look', 'failed', 'gone']);
  expect(funnel([{ event: 'invite.issued', total: 4 }, { event: 'invite.claimed', total: 2 }])).toEqual({ sent: 4, joined: 2, ready: 0, failed: 0 });
});

test('a group nobody changed goes along by its name alone', () => {
  expect(bodyOf(filled(undefined), servers)).toEqual({ label: 'Cousins', days: 7, maxUses: 1, count: 1, presetId: undefined });
  const one = managed({}, { membershipDays: 90 });
  expect(bodyOf(filled(one, { of: '3', links: '2', days: '14' }), servers, one)).toEqual({ label: 'Cousins', days: 14, maxUses: 3, count: 2, presetId: 'family' });
});
test('what is changed for one invite is what Coast takes, and the rest of the group stays', () => {
  const one = managed({ MaxParentalRating: 12, EnableContentDownloading: false }, { membershipDays: 90, access: { social: false } });
  const longer = bodyOf(filled(one, { member: '365' }), servers, one);
  expect('serverId' in longer && longer.serverId).toBe(home);
  expect(taken(longer)).toMatchObject({ account: 'managed', connectionId: home, folders: [films], jellyfin: { MaxParentalRating: 12, EnableContentDownloading: false }, membershipDays: 365, access: { social: false } });
  const open = managed({ EnableAllFolders: true, EnableContentDownloading: false });
  expect(taken(bodyOf(filled(open, { account: 'choice', every: false, libraries: [series] }), servers, open))).toMatchObject({ account: 'choice', folders: [series], jellyfin: { EnableContentDownloading: false } });
  const none = taken(bodyOf(filled(open, { account: 'coast' }), servers, open));
  expect([none.account, none.folders, none.jellyfin, none.connectionId]).toEqual(['coast', [], {}, undefined]);
  expect(taken(bodyOf(filled(undefined, { account: 'managed', every: true }), servers))).toMatchObject({ connectionId: home, jellyfin: { EnableAllFolders: true }, folders: [] });
});
test('on another server nothing is left of what was set for the first', () => {
  const two = [...servers, { id: away, name: 'Away', authorityId: away }], one = managed({ EnabledDevices: ['tv'] });
  expect(taken(bodyOf(filled(one, { server: away, libraries: [series] }), two, one))).toMatchObject({ serverId: away, connectionId: away, folders: [series], jellyfin: {} });
});
test('limits only go with an account Coast looks after', () => {
  const kept = [managed({ MaxParentalRating: 12 }), managed({ AccessSchedules: [{ DayOfWeek: 'Everyday', StartHour: 8, EndHour: 20 }] }, { jellyfinTimeZone: 'Europe/London' }), managed({}, { access: { libraryOnly: true } })];
  for (const one of kept) {
    expect(limited(one)).toBe(true);
    expect(kinds(servers, one).filter(({ disabled }) => !disabled).map(({ value }) => value)).toEqual(['managed']);
    expect(good(filled(one, { account: 'coast' }), servers, one)).toBe(false);
  }
  expect(limited(managed())).toBe(false);
  expect(why(servers, kept[0])).toBe('Family has limits only this can hold');
});
test('without Jellyfin, or a key for it, there is only a Coast account', () => {
  for (const there of [[], [{ id: bare, name: 'Bare', authorityId: null }]]) {
    expect(kinds(there).filter(({ disabled }) => !disabled).map(({ value }) => value)).toEqual(['coast']);
    expect(why(there)).toBeString();
    expect(good(filled(undefined), there)).toBe(true);
    expect(good(filled(undefined, { account: 'managed', server: bare, every: true }), there)).toBe(false);
  }
});
test('it can only be sent once it is whole', () => {
  expect(good(filled(undefined), servers)).toBe(true);
  for (const change of [{ name: ' ' }, { of: '51' }, { links: '21' }, { days: '31' }, { member: '3651' }, { account: 'managed' as const }]) expect([change, good(filled(undefined, change), servers)]).toEqual([change, false]);
  expect(good(filled(undefined, { account: 'managed', libraries: [films] }), servers)).toBe(true);
});
test('a username and a password are held to Coast’s own rules', () => {
  expect(met(usernameRules(' ada '))).toBe(true);
  expect([met(usernameRules('ab')), met(usernameRules('-ada')), met(usernameRules('ada lovelace'))]).toEqual([false, false, false]);
  expect(met(passwordRules('Harbour-9'))).toBe(true);
  expect([met(passwordRules('harbour-9')), met(passwordRules('Harbour9')), met(passwordRules('Hb-9'))]).toEqual([false, false, false]);
});

const one = (days: Window['days'], from: number, to: number): Window => ({ id: `${days}-${from}`, days, from, to });
let made = 0;
const another = () => `new-${++made}`;
test('every day Coast knows can be picked, and no other', () => {
  expect(days.map(({ value }) => value).sort()).toEqual([...scheduleDays].sort());
});
test('the hours made here are what Coast takes', () => {
  const take = (windows: Window[]) => v.safeParse(jellyfinSettingsSchema, { AccessSchedules: schedulesOf(windows) }).success;
  expect(take([fresh('a'), one('Weekend', 9.25, 24), one('Monday', 0, 0.25)])).toBe(true);
  expect(take(Array.from({ length: most }, (_, i) => fresh(String(i))))).toBe(true);
  expect(take(Array.from({ length: most + 1 }, (_, i) => fresh(String(i))))).toBe(false);
  for (const bad of [one('Monday', 20, 8), one('Monday', 8, 8)]) expect([fits(bad), take([bad])]).toEqual([false, false]);
});
test('hours come back as they went in, and the ones that were there stay the same', () => {
  const all: Schedule[] = [{ DayOfWeek: 'Weekday', StartHour: 16, EndHour: 20 }, { DayOfWeek: 'Weekday', StartHour: 16, EndHour: 20 }, { DayOfWeek: 'Weekend', StartHour: 9, EndHour: 24 }];
  const first = windowsOf(all, [], another);
  expect(new Set(first.map(({ id }) => id)).size).toBe(3);
  expect(same(schedulesOf(first), all)).toBe(true);
  expect(windowsOf([all[2]!, all[0]!], first, another).map(({ id }) => id)).toEqual([first[2]!.id, first[0]!.id]);
  expect([same(all, all.slice(1)), same([all[0]!], [all[2]!])]).toEqual([false, false]);
});
test('a time is kept in quarters, and the end of the day is midnight', () => {
  expect([clock(7), clock(7.25), clock(19.75), clock(7.999), clock(24)]).toEqual(['07:00', '07:15', '19:45', '08:00', 'midnight']);
  expect([asTime(7.25), asTime(24), asTime(0)]).toEqual(['07:15', '00:00', '00:00']);
  expect([ofTime('07:15'), ofTime('7:10'), ofTime('23:45'), ofTime('00:00'), ofTime('00:00', true), ofTime('soon')]).toEqual([7.25, undefined, 23.75, 0, 24, undefined]);
  for (const hour of [0, 6.5, 12.75, 23.75]) expect(ofTime(asTime(hour))).toBe(hour);
});
test('it says the hours in a few words', () => {
  expect(sum([])).toBe('Any time');
  expect(says(one('Weekday', 7, 20))).toBe('07:00 to 20:00');
  expect(sum(schedulesOf([one('Weekday', 7, 20)]))).toBe('Weekdays, 07:00 to 20:00');
  expect(sum(schedulesOf([one('Saturday', 9, 24), one('Sunday', 9, 21.5), fresh('x')]))).toBe('Saturday, 09:00 to midnight and 2 more');
});
test('a time zone is one Coast takes', () => {
  const zone = inviteDraftSchema.entries.jellyfinTimeZone;
  for (const name of [...zones, zoneHere(), 'Mars/Olympus', '+02:00']) expect([name, isZone(name)]).toEqual([name, v.safeParse(zone, name).success]);
  expect(isZone('')).toBe(false);
});
