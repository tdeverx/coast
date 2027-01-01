import { expect, test } from 'bun:test';
import { bodyOf, good, keeps, secured, written } from '../src/next/settings/backstage/mail';
import { inside, moment, only, password, proofs, type View } from '../src/next/settings/yours/safe';
import { noteOf } from '../src/next/notes/kinds';
import type { NotificationEntry } from '../src/lib/notifications/model';

const now = new Date(2026, 11, 27, 12, 0), at = (day: number, hour: number, month = 11, year = 2026) => new Date(year, month, day, hour).toISOString();
const view = (more: Partial<View> = {}): View => ({ mail: true, passkeysWork: true, provedUntil: null, email: 'morgan@example.com', confirmed: true, password: { has: true, changedAt: null, mustChange: false }, byMail: true, passkeys: [], app: false, mailStep: false, twice: false, ways: 2, alerts: true, codes: 0, devices: [], ...more });
const key = { id: 'one', name: 'Mac', host: 'coast.example', createdAt: at(1, 9), lastUsedAt: null };

test('when something was reads as someone would say it', () => {
  expect([moment(null, now), moment(new Date(+now - 5000).toISOString(), now), moment(at(27, 2), now).split(',')[0], moment(at(26, 22), now).split(',')[0]]).toEqual(['Not yet', 'Now', 'Today', 'Yesterday']);
  expect([moment(at(18, 9, 10), now).includes('2026'), moment(at(18, 9, 10, 2025), now).includes('2025')]).toEqual([false, true]);
  expect([inside('Today, 02:14'), inside('18 November'), inside('November 18')]).toEqual(['today, 02:14', '18 November', 'November 18']);
});
test('a password says since when it is there', () => {
  const since = (changedAt: string | null, has = true) => password(view({ password: { has, changedAt, mustChange: false } }), now);
  expect([since(null, false), since(null), since(at(27, 2)), since(new Date(+now - 1000).toISOString()), since(at(26, 2))]).toEqual(['None', 'Set', 'Since today', 'Since today', 'Since yesterday']);
});
test('the only way in stays, whichever it is', () => {
  expect([only(view(), 'byMail'), only(view({ ways: 1 }), 'byMail'), only(view({ ways: 1, byMail: false }), 'byMail')]).toEqual([false, true, false]);
  expect([only(view({ ways: 1, byMail: false, passkeys: [key] }), 'passkeys'), only(view({ ways: 1, byMail: false, passkeys: [key, { ...key, id: 'two' }] }), 'passkeys')]).toEqual([true, false]);
});
test('it’s you is shown with what someone has and what works here', () => {
  expect(proofs(view({ passkeys: [key] }))).toEqual({ password: true, passkey: true, email: true });
  expect(proofs(view({ passkeys: [key], passkeysWork: false, mail: false, password: { has: false, changedAt: null, mustChange: false } }))).toEqual({ password: false, passkey: false, email: false });
  expect(proofs(view({ confirmed: false })).email).toBe(false);
});
test('a mail server keeps its password only for the same server and name', () => {
  const settings = { host: 'smtp.example.com', port: 465, security: 'tls' as const, username: 'coast', from: 'coast@example.com', hasPassword: true }, post = written(settings, 'morgan@example.com');
  expect([keeps(post, settings), good(post, settings), 'password' in bodyOf(post)]).toEqual([true, true, false]);
  expect([good({ ...post, host: 'other.example.com' }, settings), good({ ...post, host: 'other.example.com', password: 'x' }, settings), good({ ...post, username: '' }, settings)]).toEqual([false, true, true]);
  expect([good({ ...post, port: '70000' }, settings), good({ ...post, from: 'coast' }, settings), good({ ...post, to: '' }, settings)]).toEqual([false, false, false]);
  expect([secured(post, 'starttls').port, secured({ ...post, port: '2525' }, 'none').port]).toEqual(['587', '2525']);
});
test('a sign-in from somewhere new waits for an answer, and a no goes on to a new password', () => {
  const entry = { id: 'n', kind: 'sign-in', title: 'New sign-in', body: 'Chrome on Windows, from 203.0.113.9', subjectId: 'session', destination: '/settings/account', actor: null, media: null } as unknown as NotificationEntry, note = noteOf(entry);
  expect([note.side, note.waits, note.words.line]).toEqual(['activity', true, 'Chrome on Windows, from 203.0.113.9']);
  expect(note.answers?.map(({ does, leads }) => [does, leads])).toEqual([[{ send: 'security/devices/session/settle', body: { mine: true } }, undefined], [{ send: 'security/devices/session/settle', body: { mine: false } }, '/settings/account#stolen']]);
  // One from before Coast said which device it was about can only be looked at.
  expect(noteOf({ ...entry, subjectId: null }).waits).toBe(false);
});

test('the five pictures that show nothing are not there to pick, and nobody who has one loses it', async () => {
  const { find, packs, pictures, wornOne } = await import('../src/next/settings/yours/pictures.js'), { avatarPacks, firstPictures, packArtwork } = await import('../src/lib/auth/home-profile.js');
  const xbox = packs.find(({ id }) => id === 'one')!, all = avatarPacks.find(({ value }) => value === 'one')!.artwork;
  expect(xbox.many).toBe(all.length - 5);
  for (const at of [5, 122, 139, 227, 247]) {
    const { image } = all[at - 1]!;
    for (const list of [xbox.pictures, pictures, find('xbox')]) expect(list.some(({ art }) => art === image)).toBe(false);
    expect(firstPictures).not.toContain(image);
    expect(packArtwork(image)?.image).toBe(image);
    expect(wornOne(image)?.from).toBe('Xbox One');
  }
  // The ones after them keep their number.
  expect(xbox.pictures.at(-1)).toMatchObject({ id: 'one-337', art: all[336]!.image });
});

test('every named picture is one of its pack, and looking for a title finds all of it', async () => {
  const { find, packs, setsOf } = await import('../src/next/settings/yours/pictures.js'), { named, seen } = await import('../src/next/settings/yours/picture-names.js'), { avatarPacks } = await import('../src/lib/auth/home-profile.js');
  for (const [id, names] of [...Object.entries(named), ...Object.entries(seen)]) {
    const pack = packs.find((one) => one.id === id)!;
    for (const [at, [name, from]] of Object.entries(names)) expect(pack.pictures.find((one) => one.at === Number(at))).toMatchObject({ name, from, art: avatarPacks.find(({ value }) => value === id)!.artwork[Number(at) - 1]!.image });
  }
  expect(setsOf(find('star wars')).map(({ title }) => title)).toEqual(['Star Wars']);
  // Nobody is told two things about one picture.
  for (const [id, names] of Object.entries(seen)) expect(Object.keys(names).filter((at) => named[id]?.[Number(at)])).toEqual([]);
  // Before anyone looks: only what has a title, and nothing that moves.
  expect(find('')).toHaveLength(Object.entries(named).filter(([id]) => id !== 'Steam').flatMap(([, names]) => Object.keys(names)).length);
  const looked: [words: string, name: string][] = [['jormungandr', 'Jörmungandr'], ["assassin's", 'Altaïr'], ['wall-e', 'WALL·E'], ['corgi sonny', 'Corgi'], ['dota pudge', 'Pudge']];
  for (const [words, name] of looked) expect(find(words)[0]?.name).toBe(name);
  expect(find('nobody at all')).toEqual([]);
  const sizes = setsOf(find(''), 5).map(({ all }) => all.length);
  expect(sizes.every((size) => size >= 5)).toBe(true);
  expect(sizes).toEqual([...sizes].sort((a, b) => b - a));
});
