import { expect, test } from 'bun:test';
import { flat } from '../src/lib/automations/steps';
import { all, blockOf, blocks, choices, name, open, says, type Scope } from '../src/lib/automations/blocks';
import { can, cannot, runs } from '../src/lib/automations/hooked';
import { filled, minutesOf, named, oftenOf, ready, starters, taskOf, tasks } from '../src/lib/automations/ready';
import { againstAt, find, lacks, made, put, take, touches, troubles } from '../src/lib/automations/steps';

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
  const access = (to: string) => troubles([made('person'), made('access-to', { id: 'access', set: { do: to, what: ['every-library'], days: '7' } })]).get('access');
  expect([access('give'), access('take-away')]).toEqual([undefined, 'Every library can only be given']);
  expect(lacks([made('request')])).toBeTruthy();
  expect(lacks([made('request'), made('approve')])).toBeUndefined();
  expect(find(steps, 'nothing')).toBeUndefined();
});
test('only offers what someone may touch, down to what a block can be set to', () => {
  const may = new Set<Scope>(['lists', 'notes']);
  expect(open(blocks, may).every(({ scope }) => !scope || may.has(scope))).toBe(true);
  expect(open(blocks, all)).toHaveLength(blocks.length);
  expect([...touches([made('watched'), made('note', { may })])]).toEqual(['notes']);
  expect([...touches([made('watched'), made('note')])].sort()).toEqual(['notes', 'people']);
  expect([...touches([made('time'), made('wait')])]).toEqual([]);
});
test('what comes with Coast works as it stands', () => {
  const tasked = tasks.map(({ id }) => taskOf(id, { on: true, minutes: 15 }));
  for (const one of [...ready(), ...tasked, ...starters.map(({ id, steps }) => ({ id, steps: named(steps()) }))]) {
    expect(lacks(one.steps)).toBeUndefined();
    expect(new Set(flat(one.steps).map(({ id }) => id)).size).toBe(flat(one.steps).length);
  }
  // The same names every time, so a wait finds its step again after a restart.
  expect(flat(ready()[0]!.steps).map(({ id }) => id)).toEqual(['request', 'quota', 'approve', 'until-quota', 'approve.2']);
  // A timing from before that is none of the choices stays what it was.
  expect(tasked[0]!.steps[0]!.set.often).toBe('15-minutes');
  expect(minutesOf('15-minutes')).toBe(15);
  expect(minutesOf(oftenOf(10080))).toBe(10080);
  expect(says(blockOf('every').options![0]!, '15-minutes')).toBe('15 minutes');
});
test('what Coast cannot run yet is said, and only what leads nowhere stops it', () => {
  const fair = ready().find(({ id }) => id === 'fair')!, own = [made('person'), made('season')];
  expect(runs(fair.steps)).toBe(true);
  expect(cannot(fair.steps)).toEqual([]);
  // Kept by who already had it, and said.
  expect(cannot([made('person'), made('limit')])).toEqual(['Coast can’t do “Set their Seerr quota” yet. It leaves that step out.']);
  // Something it would do is only left out. All that starts, checks, waits or asks can be done today.
  expect(runs(own)).toBe(true);
  expect(cannot(own)).toEqual(['Coast can’t do “Set the season” yet. It leaves that step out.']);
  expect(blocks.filter(({ id, as, old }) => as !== 'Then' && !old && !can(id))).toEqual([]);
  expect(cannot([made('person'), made('invite')])).toEqual(['Choose a group for “Make an invite” first.']);
  expect(cannot(taskOf('library', { on: true, minutes: 10 }).steps)).toEqual([]);
});

test('what Coast notices now starts one, and a step that names nothing yet says so', () => {
  const from = (id: string, set: Record<string, string | string[]>) => [made(id, { set })];
  expect([runs(from('fails', { what: ['emails'] })), runs(from('access', { what: 'playing' })), runs([made('won'), made('note')])]).toEqual([true, true, true]);
  expect(cannot(from('time', { often: 'monday' }))).toEqual([]);
  expect(cannot([made('person'), made('move')])).toEqual(['Choose a group for “Move them to a group” first.']);
  expect(cannot([made('person'), made('move', { set: { to: 'some-group' } })])).toEqual([]);
});

test('a choice shows what this server has to name, and only what was an example before goes back to the start', () => {
  const which = blockOf('list').options![0]! as Parameters<typeof choices>[0], to = blockOf('move').options![0]! as Parameters<typeof choices>[0];
  expect(choices(which).map(({ value }) => value)).toEqual(['up-next', 'later', 'watched']);
  expect(choices(to).map(({ label }) => label)).toEqual(['None yet']);
  name({ lists: [{ value: 'abc', label: 'Rainy days' }], groups: [{ value: 'g1', label: 'Family' }] });
  expect(choices(which).map(({ label }) => label)).toEqual(['Up next', 'Later', 'Watched', 'Rainy days']);
  expect(choices(to).map(({ label }) => label)).toEqual(['Family']);
  expect([says(which, 'abc'), says(which, 'gone')]).toEqual(['Rainy days', 'Something else']);
  name({});
  const kept = filled([{ id: 'time', block: 'time', set: { often: 'day', at: '10:00' } }, { id: 'list', block: 'list', set: { which: 'film-night' } }, { id: 'unlist', block: 'unlist', set: { which: 'abc' } }]);
  expect(kept.slice(1).map(({ set }) => set.which)).toEqual(['up-next', 'abc']);
});
