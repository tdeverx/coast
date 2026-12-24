import { expect, test } from 'bun:test';
import { flat } from '../../coastal/layout/flow';
import { blockOf, blocks } from './blocks';
import { againstAt, find, lacks, made, put, take, troubles } from './steps';

const names = (steps: Parameters<typeof flat>[0]) => flat(steps).map((step) => (step as ReturnType<typeof made>).block);

test('a block has a name of its own, and starts on something it can be set to', () => {
  expect(new Set(blocks.map(({ id }) => id)).size).toBe(blocks.length);
  for (const { options = [] } of blocks) for (const option of options) if (option.kind === 'choice') expect(option.options.map(({ value }) => value)).toContain(option.start);
});
test('only fits where it gets what it needs', () => {
  const steps = [made('time', { id: 'start' })];
  expect(againstAt(blockOf('approve'), steps, { after: 'start' })).toBe('Needs a request');
  expect(againstAt(blockOf('plan'), steps, { after: 'start' })).toBeUndefined();
});
test('removing something needs a question before it', () => {
  const steps = [made('quiet', { id: 'start' }), made('keep', { id: 'ask' })];
  expect(againstAt(blockOf('remove'), steps, { after: 'start' })).toBe('Only after asking someone');
  expect(againstAt(blockOf('remove'), steps, { after: 'ask', way: 'no-answer' })).toBeUndefined();
});
test('what splits takes along what came after it', () => {
  const steps = [made('request', { id: 'start' }), made('wait'), made('approve')];
  put(steps, { after: 'start' }, 'quota');
  expect(names(steps)).toEqual(['request', 'quota', 'wait', 'approve']);
  expect(steps).toHaveLength(2);
  put(steps, { after: 'start' }, 'started');
  expect(names(steps)).toEqual(['request', 'started', 'quota', 'wait', 'approve']);
  take(steps, steps[1]!.id);
  take(steps, steps[1]!.id);
  expect(steps.map(({ block }) => block)).toEqual(['request', 'wait', 'approve']);
});
test('comes in first in a way', () => {
  const steps = [made('request'), made('quota', { id: 'quota', ways: { yes: [made('approve')] } })];
  put(steps, { after: 'quota', way: 'yes' }, 'note');
  expect(names(steps).slice(2)).toEqual(['note', 'approve']);
});
test('says what no longer fits, and what is missing', () => {
  const steps = [made('time'), made('approve', { id: 'send' })];
  expect(troubles(steps).get('send')).toBe('Needs a request');
  expect(lacks(steps)).toBeTruthy();
  expect(lacks([])).toBeTruthy();
  expect(lacks([made('request')])).toBeTruthy();
  expect(lacks([made('request'), made('approve')])).toBeUndefined();
  expect(find(steps, 'nothing')).toBeUndefined();
});
