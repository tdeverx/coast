import { expect, test } from 'bun:test';
import { hows, order, seen, statuses } from '../src/next/hub/statuses';

const now = Date.parse('2026-12-25T12:00:00Z'), ago = (minutes: number) => new Date(now - minutes * 60_000).toISOString();

test('someone who is on something stands before who is only around, and who is away for longer comes last', () => {
  const people = [['offline', false], ['busy', false], ['online', false], ['away', true], ['online', true]] as const;
  expect(people.toSorted((one, other) => order(one[0], one[1]) - order(other[0], other[1]))).toEqual([['online', true], ['away', true], ['online', false], ['busy', false], ['offline', false]]);
});

test('when someone was last here is said in a few words', () => {
  expect(seen(ago(1), now)).toBe('Here just now');
  expect(seen(ago(12), now)).toBe('Here 12 minutes ago');
  expect(seen(ago(70), now)).toBe('Here an hour ago');
  expect(seen(ago(5 * 60), now)).toBe('Here 5 hours ago');
  expect(seen(ago(30 * 60), now)).toBe('Here yesterday');
  expect(seen(ago(4 * 24 * 60), now)).toMatch(/^Here on \w+day$/);
  expect(seen(ago(30 * 24 * 60), now)).toMatch(/^Here on .*25/);
});

test('nothing is said of a time that is not known, or still to come', () => {
  expect(seen(null, now)).toBeUndefined();
  expect(seen(undefined, now)).toBeUndefined();
  expect(seen(new Date(now + 60_000).toISOString(), now)).toBeUndefined();
});

test('every way to be has its words, and only who is not here has no dot', () => {
  expect(statuses.map(({ value }) => value)).toEqual(['automatic', 'open', 'away', 'busy', 'invisible']);
  expect(hows.offline).toBeUndefined();
  for (const how of ['open', 'online', 'away', 'busy'] as const) expect(hows[how]?.tone).toBeDefined();
  // Open is the kit's blue, and comes first among those who watch something.
  expect(hows.open?.tone).toBe('info');
  expect(order('open', true)).toBeLessThan(order('online', true));
  expect(order('busy', true)).toBeLessThan(order('open', false));
});
