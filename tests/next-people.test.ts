import { expect, test } from 'bun:test';
import * as v from 'valibot';
import { openAreas } from '../src/lib/auth/admin-areas';
import { inviteDraftSchema } from '../src/lib/auth/invites';
import { baseSheet, filled, following, managedRights, openOf, rightOf, rights, type Sheet } from '../src/lib/auth/rights';
import { about, blank, bodyOf, changesLine, choices, comesTo, counted, didWords, differs, endOf, every, everyoneBody, finer, held, iconOf, inside, leaving, lengths, lines, meant, member, missedWords, outside, picked, reach, reachCount, refuses, runners, said, saying, seen, sheetOf, terms, told, underway, until, valueOf, withAccount, type Did, type Someone } from '../src/next/people/access';
import { writeAs } from 'coastal/plain';

writeAs('en-GB');

const now = new Date(2026, 0, 31, 20, 15), server = '11111111-1111-4111-8111-111111111111', library = 'a'.repeat(32);
const someone = (id: string, more: Partial<Someone> = {}): Someone => ({ id, username: id, name: null, avatar: null, role: 'user', owner: false, groupId: null, disabled: false, expiresAt: null, seenAt: null, managed: false, homeOf: null, exceptions: 0, createdAt: now.toISOString(), mayChange: true, ...more });
const right = (id: string) => rightOf(id)!;
const managed = () => withAccount(blank(), 'managed', server);

test('an end is a real moment, by the clock of whoever chooses', () => {
  expect(endOf('', now)).toBeNull();
  expect(endOf('tonight', now)).toBe(new Date(2026, 1, 1).toISOString());
  expect(endOf('week', now)).toBe(new Date(2026, 1, 7, 20, 15).toISOString());
  // There is no 31 February, and no 29 February in the year after 2028.
  expect(endOf('month', now)).toBe(new Date(2026, 1, 28, 20, 15).toISOString());
  expect(endOf('year', new Date(2028, 1, 29, 9))).toBe(new Date(2029, 1, 28, 9).toISOString());
  for (const { value } of [...lengths, ...terms]) if (value) expect(new Date(endOf(value, now)!).getTime()).toBeGreaterThan(now.getTime());
});
test('an end in words', () => {
  expect(until(null, now)).toBe('No end');
  expect(until(endOf('tonight', now), now)).toBe('Until tonight');
  expect(until(new Date(2026, 0, 31, 22).toISOString(), now)).toBe('Until 22:00');
  expect(until(new Date(2026, 1, 1, 12).toISOString(), now)).toBe('Until tomorrow');
  expect(until(new Date(2026, 1, 3, 12).toISOString(), now)).toBe('Until Tuesday');
  expect(until(endOf('week', now), now)).toBe('Until 7 February');
  expect(until(endOf('year', now), now)).toBe('Until 31 January 2027');
  expect(until(new Date(2026, 0, 31, 20).toISOString(), now)).toBe('Ends any moment');
  expect(member(new Date(2026, 0, 30).toISOString(), now)).toBe('Ended');
});
test('when someone was last here', () => {
  expect([null, now, new Date(2026, 0, 31, 9), new Date(2026, 0, 30, 23), new Date(2026, 0, 28), new Date(2025, 11, 1)].map((at) => seen(at && at.toISOString(), now))).toEqual(['Not yet', 'Now', 'Today', 'Yesterday', 'Wednesday', '1 December 2025']);
});
test('who stands where', () => {
  const all = [someone('rowan', { role: 'admin', groupId: 'g' }), someone('morgan', { role: 'admin', owner: true }), someone('joss', { groupId: 'g' }), someone('pip', { homeOf: 'morgan', disabled: true, exceptions: 1 })];
  expect(runners(all).map(({ id }) => id)).toEqual(['morgan', 'rowan']);
  // An admin gets everything, so a group they were in before says nothing about them.
  expect(inside(all, 'g').map(({ id }) => id)).toEqual(['joss']);
  expect(about(all[3]!, all, now)).toBe('Suspended, morgan’s home, Something of their own');
  expect(about(all[2]!, all, now)).toBeUndefined();
});
test('it says why someone cannot be changed', () => {
  const owner = { you: { id: 'morgan', owner: true }, may: { change: true, makeAdmins: true } }, admin = { you: { id: 'rowan', owner: false }, may: { change: true, makeAdmins: false } }, looks = { ...admin, may: { change: false, makeAdmins: false } };
  const morgan = someone('morgan', { role: 'admin', owner: true, mayChange: false }), rowan = someone('rowan', { role: 'admin', mayChange: false }), joss = someone('joss');
  expect(said(morgan, owner)).toStartWith('There is always one owner');
  expect(said(morgan, admin)).toBe('Nobody else can change the owner.');
  expect(said(rowan, admin)).toContain('This is you');
  expect(said(joss, admin)).toBeUndefined();
  expect(said({ ...joss, mayChange: false }, looks)).toBe('You can look, but not change this.');
});
test('every right has an icon, and every choice comes back as what it stands for', () => {
  for (const one of rights) {
    if (!one.setting) expect([one.id, iconOf(one)]).not.toEqual([one.id, 'sliders']);
    if (!['feature', 'age', 'bitrate'].includes(one.kind)) continue;
    for (const value of one.kind === 'feature' ? [true, false, null] : [null, 7, 40]) {
      expect(valueOf(one, picked(value))).toBe(value);
      expect(choices(one, value).map((choice) => choice.value)).toContain(picked(value));
    }
  }
  // Only what can be left to the server says so.
  expect(choices(right('music'), true).map(({ label }) => label)).toEqual(['On', 'Off']);
  expect(choices(right('music'), true, true).map(({ label }) => label)).toEqual(['As everyone', 'On', 'Off']);
});
test('what only Jellyfin keeps is there for an account Coast made in it', () => {
  expect(lines(false).map(({ name }) => name)).toEqual(['In Coast']);
  expect(lines(true).map(({ name }) => name)).toEqual(['In Coast', 'Libraries', 'Quality', 'Hours']);
});
test('it refuses what Coast refuses, before it is sent', () => {
  const some = right('libraries').write(managed(), [library]), aged = (sheet: Sheet) => right('age').write(sheet, 12);
  const cases: Sheet[] = [blank(), managed(), some, aged(some), aged(managed()), right('libraries').write(managed(), []), aged(withAccount(some, 'choice', server)), right('sharing').write(aged(some), true),
    right('hours').write(managed(), { windows: [{ DayOfWeek: 'Everyday', StartHour: 8, EndHour: 20 }], zone: 'Europe/London' })];
  expect(cases.map((sheet) => [refuses(sheet) === undefined, held(sheet)])).toEqual([[true, false], [true, false], [true, false], [true, true], [false, true], [false, false], [false, true], [false, true], [false, true]]);
  for (const sheet of cases) expect(v.safeParse(inviteDraftSchema, structuredClone(sheet.defaults)).success).toBe(refuses(sheet) === undefined);
});
test('what Jellyfin still has to take is on its way', () => {
  const has = { id: 'kit', managed: true, groupId: null, now: managed(), group: null, exceptions: [{ right: 'libraries', value: [library], until: null }, { right: 'music', value: true, until: null }] };
  expect(right('libraries').read(meant(has))).toEqual([library]);
  expect([underway(right('libraries'), has), underway(right('age'), has), underway(right('music'), has), underway(right('libraries'), { ...has, managed: false })]).toEqual([true, false, false, false]);
  // An age limit fits once the libraries are chosen, also before Jellyfin has them.
  expect(refuses(right('age').write(meant(has), 12))).toBeUndefined();
});
test('another kind of account takes along what is Coast’s, and starts over with what is Jellyfin’s', () => {
  const sheet = right('age').write(right('libraries').write(right('requests').write(managed(), false), [library]), 12);
  expect(withAccount(sheet, 'choice', server).defaults).toMatchObject({ account: 'choice', folders: [library] });
  expect(withAccount(sheet, 'managed', 'other').defaults).toMatchObject({ serverId: 'other', folders: [], jellyfin: { EnableAllFolders: true } });
  const coast = withAccount(sheet, 'coast');
  expect(coast.defaults).toMatchObject({ account: 'coast', folders: [], jellyfin: {} });
  expect(coast.defaults.serverId).toBeUndefined();
  expect(right('requests').read(coast)).toBe(false);
});
test('a group is changed once something else is said, and is sent as Coast takes it', () => {
  const start = blank();
  expect(differs(start, right('music').write(right('music').write(start, true), null))).toBe(false);
  expect(differs(start, right('music').write(start, true))).toBe(true);
  expect(differs(start, managed())).toBe(true);
  expect(bodyOf(' Friends ', start)).toEqual({ name: 'Friends', sheet: start });
  expect(bodyOf('Friends', managed(), 'g')).toMatchObject({ id: 'g', serverId: server });
  // Nothing of the row but what a group says.
  expect(Object.keys(sheetOf({ ...start, id: 'g', name: 'x' } as Sheet))).toEqual(['defaults', 'features']);
});
test('what changes, who it did not reach and what admins get to, in words', () => {
  expect(changesLine([{ right: 'music', from: null, to: true }, { right: 'libraries', from: 'all', to: [library] }, { right: 'gone', from: null, to: true }], { [library]: 'Films' })).toBe('Music: As everyone to On. Libraries: All to Films');
  expect(missedWords([{ id: 'a', username: 'joss', message: 'Wait.' }])).toEqual({ what: 'The change for joss', why: 'Wait.' });
  expect(missedWords([{ id: 'a', username: 'joss', message: 'Wait.' }, { id: 'b', username: 'pip', message: 'No.' }]).what).toBe('The change for 2 people');
  expect(reach(openAreas)).toBe('Everything');
  expect(reach({ ...openAreas, server: 'hidden', services: 'view' })).toBe('People, Requests, Automations, Titles and artwork');
  expect([openAreas, { ...openAreas, server: 'view' as const }].map(reachCount)).toEqual(['Everything', '5 of 6 parts']);
  expect(reach({ people: 'view', requests: 'hidden', automations: 'hidden', services: 'hidden', server: 'hidden', titles: 'hidden' })).toBe('Only looks');
  expect(reach({ people: 'hidden', requests: 'hidden', automations: 'hidden', services: 'hidden', server: 'hidden', titles: 'hidden' })).toBe('Nothing');
});
test('what changed, without what was written down twice', () => {
  const at = (seconds: number) => new Date(now.getTime() + seconds * 1000).toISOString(), did = (id: string, event: string, seconds: number, details?: Did['details'], subjectName = 'joss'): Did => ({ id, event, createdAt: at(seconds), subjectName, details });
  const all = [did('1', 'account.group', 0, { from: null, to: 'Friends' }), did('2', 'account.access-updated', 1), did('3', 'account.access-updated', 60), did('4', 'preset.saved', 2), did('5', 'account.access-updated', 1, null, 'pip')];
  expect(told(all).map(({ id }) => id)).toEqual(['1', '3', '5']);
  expect(didWords(all[0]!, {}, now)).toEqual({ label: 'Group changed', line: 'No group to Friends' });
  expect(didWords(did('6', 'account.exception', 0, { right: 'music', value: true, until: endOf('week', now) }), {}, now)).toEqual({ label: 'Music', line: 'On, until 7 February' });
  expect(didWords(did('9', 'account.exception', 0, { right: 'music', value: false, until: endOf('tonight', now) }), {}, now)?.line).toBe('Off, until 31 January');
  expect(didWords(did('10', 'server.features', 0, { features: { music: true, game: false } }), {}, now)?.line).toBe('Music: On, Games: Off');
  expect(didWords(did('7', 'admins.areas', 0, { areas: { server: 'view' }, makes: true }), {}, now)).toEqual({ label: 'What admins get to', line: 'Server: View, Make admins: On' });
  expect(didWords(did('8', 'something.else', 0))).toBeUndefined();
});
test('whether Jellyfin keeps someone out, and whether it knows yet', () => {
  const at = (remoteState: string | null, remoteFailure = false) => outside({ remoteState, remoteFailure });
  expect([null, '', 'active', 'apply-pending', 'restore-pending'].map((state) => at(state).on)).toEqual([false, false, false, false, false]);
  expect(['disable-pending', 'disabled-manual', 'disabled-expiry', 'disabled-external'].map((state) => at(state).on)).toEqual([true, true, true, true]);
  expect([at('disable-pending'), at('restore-pending')].map(({ late, line }) => [late, line])).toEqual([[true, 'On its way to Jellyfin'], [true, 'On its way to Jellyfin']]);
  expect([at('disable-pending', true), at('failed')].map(({ late, line }) => [late, line])).toEqual([[false, 'Jellyfin didn’t take it'], [false, 'Jellyfin didn’t take it']]);
  expect(at('disabled-manual').line).toBeUndefined();
});
test('a number someone writes is one Coast takes, or nothing at all', () => {
  expect(['', ' ', '1', '12.5', '1000'].map((text) => counted(text, 1000))).toEqual([null, null, 1, 12.5, 1000]);
  expect(['0', '-4', '1001', 'fast'].map((text) => counted(text, 1000))).toEqual([undefined, undefined, undefined, undefined]);
  expect([counted('2.5', 50, true), counted('50', 50, true)]).toEqual([undefined, 50]);
});

const age = right('age'), tv = right('EnableLiveTvAccess'), downloads = right('EnableContentDownloading'), convert = right('convert'), sound = right('EnableAudioPlaybackTranscoding');
test('every setting of Jellyfin stands on one page behind, and not on the first', () => {
  expect(finer.flatMap(({ rights }) => rights.map(({ id }) => id)).sort()).toEqual(rights.filter(({ setting }) => setting).map(({ id }) => id).sort());
  expect(finer.map(({ name }) => name)).toEqual(['What they see', 'Playing', 'What they may change', 'From where', 'Live TV', 'How Jellyfin starts out']);
  // None of them comes back as something else than it was set to, and setting what is there changes nothing.
  for (const one of managedRights) { const sheet = managed(); expect([one.id, one.read(one.write(sheet, one.read(sheet)))]).toEqual([one.id, one.read(sheet)]); }
});
test('a group from before says what it said, and leaves open what it never did', () => {
  const group = age.write(right('libraries').write(managed(), [library]), 12), everyone = baseSheet({});
  const open = openOf(group, null, everyone);
  expect(open).not.toContain('age'); expect(open).not.toContain('libraries'); expect(open).toContain('bitrate'); expect(open).toContain('EnableLiveTvAccess');
  // Filled in it is what it was, so nobody gets anything else.
  const whole = filled(group, open, everyone);
  for (const one of managedRights) expect([one.id, one.read(whole)]).toEqual([one.id, one.read(group)]);
  // Said with a word it is the group's own, also where that comes to the same.
  expect(openOf(tv.write(group, false), null, everyone)).not.toContain('EnableLiveTvAccess');
  // Where Everyone has come to say something else, one without a word keeps what it had.
  expect(openOf(group, null, baseSheet({ EnableLiveTvAccess: true }))).not.toContain('EnableLiveTvAccess');
});
test('a group follows Everyone where it says nothing, and only there', () => {
  const kept = managed(), everyone = baseSheet({ EnableLiveTvAccess: true, bitrate: 20, libraries: [library, 'b'.repeat(32)] });
  let draft = { name: 'Friends', sheet: kept, open: every }, whole = comesTo(draft, kept, everyone, [{ ItemId: library }]);
  // Of the libraries the ones on its server.
  expect([tv, right('bitrate'), right('libraries')].map((one) => one.read(whole))).toEqual([true, 20, [library]]);
  draft = saying(draft, whole, tv, false); whole = comesTo(draft, kept, everyone);
  expect([tv.read(whole), draft.open.includes(tv.id)]).toEqual([false, false]);
  draft = leaving(draft, tv);
  expect(tv.read(comesTo(draft, kept, everyone))).toBe(true);
  // Converting says the sound along, so that is the group's own then too, and is left along with it.
  draft = saying(draft, whole, convert, false);
  expect([draft.open.includes(sound.id), sound.read(comesTo(draft, kept, everyone))]).toEqual([false, false]);
  draft = saying(draft, comesTo(draft, kept, everyone), sound, true);
  expect([convert, sound].map((one) => one.read(comesTo(draft, kept, everyone)))).toEqual([false, true]);
  expect(comesTo(leaving(draft, convert), kept, everyone)).toMatchObject({ defaults: { jellyfin: { EnableVideoPlaybackTranscoding: true, EnableAudioPlaybackTranscoding: true } } });
});
test('who has no group goes along where they were as everyone was', () => {
  const before = baseSheet({}), after = baseSheet({ EnableLiveTvAccess: true, bitrate: 20, EnableContentDownloading: true }), now = right('bitrate').write(managed(), 8);
  const { sheet, kept } = following(now, before, after, ['EnableContentDownloading']);
  expect([tv, right('bitrate'), downloads].map((one) => one.read(sheet))).toEqual([true, 8, false]);
  expect(kept).toEqual([{ right: 'bitrate', value: 8 }]);
});
test('once the last limit is gone, Coast no longer keeps the rest away', () => {
  const limited = age.write(right('libraries').write(managed(), [library]), 12), kept: Sheet = { ...limited, defaults: { ...limited.defaults, access: { libraryOnly: true } } };
  const draft = { name: 'Kids', sheet: kept, open: [] as string[] };
  expect(held(comesTo(draft, kept, baseSheet({})))).toBe(true);
  expect(held(comesTo(saying(draft, kept, age, null), kept, baseSheet({})))).toBe(false);
  // Someone who was held to their libraries without a limit stays so.
  const only: Sheet = { ...managed(), defaults: { ...managed().defaults, access: { libraryOnly: true } } };
  expect(held(comesTo({ name: '', sheet: only, open: [] }, only, baseSheet({})))).toBe(true);
});
test('of Everyone only what changed is sent', () => {
  const kept = { ...baseSheet({ bitrate: 20 }), features: { music: true } };
  expect(everyoneBody(right('music').write(kept, false), kept)).toEqual({ features: { music: false } });
  expect(everyoneBody(tv.write(kept, true), kept)).toEqual({ features: {}, rights: { bitrate: 20, EnableLiveTvAccess: true } });
  expect(everyoneBody(right('bitrate').write(kept, null), kept)).toEqual({ features: {}, rights: {} });
  // What another says along is sent too, also where it is as an account starts out.
  const sound = right('EnableAudioPlaybackTranscoding'), loud = sound.write(right('convert').write(kept, false), true), sent = everyoneBody(loud, kept).rights!;
  expect(sent).toEqual({ bitrate: 20, convert: false, EnableAudioPlaybackTranscoding: true });
  expect(sound.read(baseSheet(sent))).toBe(true);
  expect(didWords({ event: 'server.features', details: { features: { music: false }, rights: { SubtitleMode: 'Always' } } })).toEqual({ label: 'Everyone changed', line: 'Music: Off, Subtitles (How Jellyfin starts out): Always' });
});
