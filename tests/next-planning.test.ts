import { describe, expect, test } from 'bun:test';
import { compileRunes, moduleUrl } from './fixtures/ui-script';
import { ahead, amid, dateOf, isOver, isoOf, momentOf, only, says, spoken, startsAt, times } from '../src/next/planning/moments';
import { writeAs } from 'coastal/plain';

writeAs('en-GB');

const now = new Date(2026, 11, 28, 18, 10);

describe('moments', () => {
  test('a moment goes to the server and comes back the same', () => {
    for (const moment of ['2026-12-28 1230', '2026-12-31 1440', '2027-01-01 540']) expect(momentOf(isoOf(moment))).toBe(moment);
  });
  test('midnight is the end of the day before', () => {
    expect(dateOf('2026-12-28 1440')).toEqual(new Date(2026, 11, 29));
    expect(says(isoOf('2026-12-28 1440'), now)).toBe('Tonight at 00:00');
    expect(times.at(-1)!.id).toBe('1440');
  });
  test('a day has the name people give it', () => {
    expect(says(isoOf('2026-12-28 600'), now)).toBe('Today at 10:00');
    expect(says(isoOf('2026-12-29 1230'), now)).toBe('Tomorrow at 20:30');
    expect(says(isoOf('2027-01-02 1230'), now)).toBe('Saturday at 20:30');
    expect(says(isoOf('2027-01-04 1230'), now)).toMatch(/^Mon,? 4 Jan at 20:30$/);
    expect(amid('Tomorrow at 20:30')).toBe('tomorrow at 20:30');
    expect(amid('Tuesday at 20:30')).toBe('Tuesday at 20:30');
  });
  test('today is left out once none of its times is left', () => {
    expect(ahead(7, now)[0]!.id).toBe('2026-12-28');
    expect(isOver('2026-12-28 1080', now)).toBe(true);
    expect(isOver('2026-12-28 1110', now)).toBe(false);
    expect(ahead(7, now)).toHaveLength(7);
  });
  test('what everyone chooses from has only its own days and times', () => {
    const room = only(['2026-12-30 1230', '2026-12-28 1290', '2026-12-30 1290'], now);
    expect(room.days.map(({ id }) => id)).toEqual(['2026-12-28', '2026-12-30']);
    expect(room.times.map(({ label }) => label)).toEqual(['20:30', '21:30']);
  });
  test('lengths in words, and a whole night starts earlier', () => {
    expect([spoken(0), spoken(45), spoken(120), spoken(253)]).toEqual(['0 min', '45 min', '2 hr', '4 hr 13 min']);
    expect(Number(startsAt(2))).toBeLessThan(Number(startsAt(1)));
  });
});

type Asked = { id: string; answer: string; slots: string[] };
type Party = { id: string; slots: string[]; asked: Asked[] };
type Planning = { makes: Record<string, string[]>; made(party: Party): string[] };
test('a time the host took away again is not among what someone can make', async () => {
  const source = (await Bun.file('src/next/planning/planning.svelte.ts').text()).replace(/^import (?!type).*$/gm, '');
  const { Planning } = await import(moduleUrl(compileRunes(source))) as { Planning: new (...all: unknown[]) => Planning };
  const planning = new Planning(() => ({ parties: true, planning: true }), () => 'me', () => {}, () => {}), party = { id: 'p', slots: ['8', '9'], asked: [{ id: 'me', answer: 'yes', slots: ['8'] }] };
  expect(planning.made(party)).toEqual(['8']);
  planning.makes = { p: ['8', '9'] };
  expect(planning.made(party)).toEqual(['8', '9']);
  expect(planning.made({ ...party, slots: ['9', '10'], asked: [{ id: 'me', answer: 'asked', slots: [] }] })).toEqual(['9']);
});

test('who cannot play what is on is said short, and with a number when it is only some', async () => {
  const source = (await Bun.file('src/next/planning/planning.svelte.ts').text()).split('\n').find((line) => line.startsWith('export const lacksOf'))!;
  const { lacksOf } = await import(moduleUrl(new Bun.Transpiler({ loader: 'ts' }).transformSync(source))) as { lacksOf: (lacks: string[] | undefined, titles: string[]) => string | undefined };
  expect([lacksOf(undefined, ['a']), lacksOf([], ['a']), lacksOf(['a'], ['a']), lacksOf(['a'], ['a', 'b', 'c'])]).toEqual([undefined, undefined, 'Can’t play', 'Can’t play 1 of 3']);
});
