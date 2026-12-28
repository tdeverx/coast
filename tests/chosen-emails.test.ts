import { expect, test } from 'bun:test';
import { aboutEmail, emailKinds, emailsSince } from '../src/lib/emails/model';
import { messageParts, type Message, type Picture } from '../src/lib/server/mail/pieces';
import { hourAt, lastIssue, long, momentAt, named, zoneOf } from '../src/lib/server/emails/times';
import { automationLetter, fittingNews, laterLetter, nearLetter, newsLetter, noticeLetter, partyLetter, people, requestLetter, soonLetter, tipsLetter, waitingLetter, type News, type Title } from '../src/lib/server/emails/words';
import { read, write, options, merged, type Account } from '../src/next/settings/mine';
import { yours } from '../src/next/settings/yours';

const at = 'https://watch.example/', pair = { day: 'AAAA', night: 'BBBB' }, picture = (cid: string): Picture => ({ cid, content: 'AAAA' });
const title = (i: number): Title => ({ name: `The ${i}th <Night> & Ferry`, about: 'Movie, 1 h 41 min', href: `${at}media/${i}`, top: pair, ticket: pair, row: picture(`row-${i}`), poster: picture(`poster-${i}`), wide: picture(`wide-${i}`) });
const some = (many: number, from = 0) => Array.from({ length: many }, (_, i) => title(i + from)), who = { name: 'Rowan', face: 'AAAA' };
const full: News = { every: 'month', span: '1 to 31 December', month: 'December', next: 'January', most: 'Sundays', hours: 42, movies: 9, episodes: 31, watched: some(5).map(({ name }, i) => ({ name, minutes: 700 - i * 90 })), fresh: some(70), beyond: 812,
  leaving: some(12, 100).map((one) => ({ ...one, until: '4 January', act: at })), shows: some(12, 200).map((one) => ({ title: one, line: '4 new episodes', end: 'S2 E3 to E6' })), loved: some(6, 300).map((one) => ({ ...one, by: ['Ana', 'Theo', 'Pip'], stars: 4.5 })),
  tonight: some(4, 400).map((one) => ({ ...one, why: 'You didn’t finish it', end: '48 min left' })), coming: Array.from({ length: 12 }, (_, i) => ({ day: 'Fri', date: `${i + 1}`, all: [{ name: 'Night Ferry', line: 'Party with Rowan, 20:00' }, { name: 'Keepers', line: 'S2 E7' }] })), wall: pair, href: at };
const party = { name: 'Night Ferry', also: ['Ana', 'Theo'], day: 'Friday', when: 'Friday at 20:00', choices: 0, date: '1 January', long: '1 h 52 min', href: at, look: title(1) };
const all: Record<string, Message> = {
  party: partyLetter(who, party), choose: partyLetter(who, { ...party, when: null, choices: 3 }), soon: soonLetter({ ...party, minutes: 60, when: 'Today at 20:00', host: 'Rowan', coming: ['Rowan', 'Ana'] }), tip: tipsLetter([{ ...title(1), from: 'Rowan' }], at), tips: tipsLetter([1, 2, 3].map((i) => ({ ...title(i), from: 'Rowan' })), at),
  near: nearLetter('Rowan', 2, title(1), { season: 2, episode: 6, long: '52 min' }), ready: requestLetter('ready', [title(1)], at), many: requestLetter('waits', some(3), at), later: laterLetter(some(2), at), notice: noticeLetter(who, { title: 'A quiet evening', body: 'One line\nand <b>more</b>' }, some(4), at),
  automation: automationLetter({ title: 'For Sunday', body: 'A new one' }, 'Sundays', title(1), at), waiting: waitingLetter(Array.from({ length: 20 }, (_, i) => [`Person ${i}`, 'Night Ferry']), at), month: fittingNews({ ...full, fresh: some(70).map((one) => ({ ...one, name: `${one.name}, and what came after it in the winter` })) }), week: fittingNews({ ...full, every: 'week', beyond: 0 }),
};
test('every email carries exactly the pictures it shows, loads nothing, and is short enough for every mail app', () => {
  for (const [name, message] of Object.entries(all)) {
    const { html, text, attachments } = messageParts(message, { host: 'watch.example', choose: `${at}settings/notifications` }), shown = new Set([...html.matchAll(/cid:([\w-]+)/g)].map(([, cid]) => cid!));
    expect([name, ...[...shown].sort()]).toEqual([name, ...attachments.map(({ cid }) => String(cid)).sort()]);
    expect(html).not.toMatch(/(?:src=|url\()["']?https?:/); expect(html).not.toContain('<script'); expect(html).not.toContain('<Night>'); expect(html).not.toContain('<b>more');
    // Gmail cuts off what is longer than 102 KB.
    expect({ name, long: Buffer.byteLength(html) > 100_000 }).toEqual({ name, long: false });
    expect(html).not.toContain('undefined'); expect(text).not.toMatch(/undefined|null|NaN/); expect(text).toContain('Choose your emails: https://watch.example/settings/notifications');
  }
});
test('what they say fits how many there are', () => {
  expect(people(['Ana'])).toBe('Ana'); expect(people(['Ana', 'Theo', 'Pip'])).toBe('Ana, Theo and Pip'); expect(people(['Ana', 'Theo', 'Pip', 'Sol'])).toBe('Ana, Theo and 2 more');
  expect(all.choose!.subject).toBe('Rowan is planning a party'); expect(all.party!.subject).toBe('Rowan planned a party for Friday'); expect(all.soon!.title).toBe('Starts in 1 hour');
  expect(all.many!.title).toBe('3 of your requests have to wait'); expect(all.month!.line).toBe('You watched the most on Sundays.'); expect(messageParts(all.month!).text).toMatch(/And 8\d\d more/);
  // A part with nothing in it isn't there, and nothing leads elsewhere for the rest.
  const { text } = messageParts(newsLetter({ ...full, fresh: [], beyond: 0, leaving: [], shows: [], loved: [], tonight: [], coming: [] })); expect(text).not.toMatch(/New this|Leaving|Your shows|Loved|night in|Coming/); expect(text.match(/https:/g)).toHaveLength(1);
});
test('days and hours are the ones where someone lives', () => {
  const summer = momentAt('2027-07-02', 16, 'Europe/Berlin'); expect(summer.toISOString()).toBe('2027-07-02T14:00:00.000Z'); expect(hourAt(summer, 'Europe/Berlin')).toBe(16); expect(momentAt('2027-03-28', 16, 'Europe/Berlin').toISOString()).toBe('2027-03-28T14:00:00.000Z');
  expect(lastIssue('week', 'Europe/Berlin', new Date('2027-01-01T14:59:00Z')).day).toBe('2026-12-25'); expect(lastIssue('week', 'Europe/Berlin', new Date('2027-01-01T15:00:00Z')).day).toBe('2027-01-01');
  expect(lastIssue('month', 'America/New_York', new Date('2027-01-01T13:59:00Z')).day).toBe('2026-12-01'); expect(lastIssue('month', 'America/New_York', new Date('2027-01-01T14:00:00Z')).day).toBe('2027-01-01');
  const now = new Date('2026-12-28T12:00:00Z'); expect([0, 1, 3, 9].map((days) => named(new Date(now.getTime() + days * 86_400_000), 'UTC', now))).toEqual(['today', 'tomorrow', 'Thursday', '6 January']); expect(long(101)).toBe('1 h 41 min'); expect(long(60)).toBe('1 h'); expect(zoneOf('Nowhere/Land')).toBeTruthy();
});
test('they are off at first, and only what someone has is offered', () => {
  const setting = yours.flatMap(({ groups }) => groups).flatMap(({ settings }) => settings).find(({ id }) => id === 'emails')!;
  const account = { settings: {}, policy: { featurePermissions: { social: true, parties: false, requests: true } }, device: {}, managed: false } as unknown as Account, values = (one: Account) => options(setting, one)!.map(({ value }) => value);
  expect(read(setting, account)).toEqual([]); expect(values(account)).not.toContain('parties'); expect(values(account)).not.toContain('waiting'); expect(values({ ...account, admin: true })).toContain('waiting'); expect(emailKinds.every((kind) => aboutEmail(kind).label)).toBe(true);
  // What isn't shown right now stays as it was.
  const { patch } = write(setting, ['tips'], { ...account, settings: { emails: { kinds: ['parties'], news: 'week' } } }); expect(patch).toEqual({ emails: { kinds: ['parties', 'tips'] } }); expect(merged({ emails: { news: 'week' } }, patch!).emails).toEqual({ news: 'week', kinds: ['parties', 'tips'] });
});
test('each counts from when it was turned on, and one that is changed counts anew', () => {
  const first = emailsSince(undefined, undefined, { kinds: ['tips'], news: 'week' }, new Date('2026-12-01')), then = emailsSince({ kinds: ['tips'], news: 'week' }, first, { kinds: ['tips', 'near'], news: 'month' }, new Date('2026-12-20'));
  expect(then).toEqual({ tips: '2026-12-01T00:00:00.000Z', near: '2026-12-20T00:00:00.000Z', news: '2026-12-20T00:00:00.000Z' }); expect(emailsSince({ kinds: ['tips'] }, then, { kinds: [], news: 'off' })).toEqual({});
});
