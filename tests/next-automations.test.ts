import { expect, test } from 'bun:test';
import type { ComponentProps } from 'svelte';
import { all, blockOf, jobs } from '../src/lib/automations/blocks';
import { ownSteps, ready, taskOf, tasks, type Automation } from '../src/lib/automations/ready';
import { find, flat, lacks, made, put, short, take } from '../src/lib/automations/steps';
import type Automations from '../src/next/automations/Automations.svelte';
import type Mine from '../src/next/automations/Mine.svelte';
import { byEvent, changed, choicesOf, days, earned, few, fits, fixed, forAdmins, goes, halfway, halted, laid, lineOf, others, said, standsAt, starts, stateOf, takes, type One, was, watchedLine, when, why } from '../src/next/automations/words';
import { writeAs } from 'coastal/plain';

writeAs('en-GB');

// What whoever mounts them hands over. Checked with the types.
const mounted: [ComponentProps<typeof Automations>, ComponentProps<typeof Mine>] = [{ path: ['queue'], onpath: () => {} }, {}];

const now = new Date(2026, 11, 23, 18, 0), at = (...to: [number, number, number, number?]) => new Date(2026, ...to).toISOString();
const one = (from: Automation, more: Partial<One> = {}): One => ({ ...from, runs: true, cannot: [], lacks: lacks(from.steps), waits: false, missing: false, ...more });
const came = (id: string, more: Partial<One> = {}) => one(ready().find((one) => one.id === id)!, more);
const task = (id: 'library' | 'trakt' | 'backup', more: Partial<One> = {}) => one(taskOf(id, id === 'backup' ? { on: true, at: '03:30', zone: 'Europe/Amsterdam' } : { on: true, minutes: 60, ...(id === 'library' && { full: 24 }) }), more);
const runs = { paused: '' as const, developer: false, you: { owner: true } };

test('they are mounted like the other tabs', () => { expect(mounted[0].path).toEqual(['queue']); });
test('how one is, in a word', () => {
  expect(stateOf(came('queue'), runs)).toBe('On');
  expect(stateOf(came('watch'), runs)).toBe('Trying out');
  expect(stateOf(came('queue', { how: 'ask' }), runs)).toBe('Asks you first');
  expect(stateOf(came('queue', { on: false }), runs)).toBe('Off');
  expect(stateOf(came('queue', { runs: false }), runs)).toBe('Can’t run yet');
  expect(stateOf(task('trakt', { missing: true, on: false }), runs)).toBe('Not available');
});
test('a pause leaves the tasks going, and one by an admin what is locked', () => {
  expect(halted(came('queue'), { paused: 'admin', developer: false })).toBe(true);
  expect(halted(came('share'), { paused: 'admin', developer: false })).toBe(false);
  expect(halted(came('share'), { paused: 'owner', developer: false })).toBe(true);
  expect(halted(task('library'), { paused: 'owner', developer: false })).toBe(false);
  expect(halted(task('library'), { paused: 'owner', developer: true })).toBe(true);
});
test('the line under a name', () => {
  const next = at(11, 23, 18, 4);
  expect(lineOf(task('trakt', { next }), runs, now)).toBe('In 4 minutes');
  expect(lineOf(task('trakt', { next, waits: true }), runs, now)).toBe('Waits until it’s quiet');
  expect(lineOf(task('library', { next }), { ...runs, you: { owner: false } }, now)).toBe('Locked');
  expect(lineOf(task('trakt', { next, on: false }), runs, now)).toBeUndefined();
});
test('when something will be, and when it was', () => {
  expect([at(11, 23, 17), at(11, 23, 18, 1), at(11, 23, 18, 59), at(11, 23, 22, 30), at(11, 24, 3, 30), at(11, 27, 3), at(11, 31, 3), new Date(2027, 0, 9).toISOString()].map((then) => when(then, now)))
    .toEqual(['Any moment', 'In a minute', 'In 59 minutes', 'Today, 22:30', 'Tomorrow, 03:30', 'Sunday', '31 December', '9 January 2027']);
  expect([at(11, 23, 18), at(11, 23, 9, 5), at(11, 22, 23), at(11, 19, 3), at(10, 2, 3)].map((then) => was(then, now))).toEqual(['Now', '09:05', 'Yesterday', 'Saturday', '2 November']);
});
test('why a request waits', () => {
  expect(why('quota', at(11, 23, 19), now)).toBe('waits for quota');
  expect(why('wait', at(11, 24, 3, 30), now)).toBe('goes tomorrow, 03:30');
  expect(why('wait', at(11, 27, 3), now)).toBe('goes Sunday');
  expect(why('new', undefined, now)).toBe('goes any moment');
});
test('standing by hand goes before what was worked out', () => {
  expect(standsAt({ byHand: 'low', level: 'good' })).toBe('low');
  expect(standsAt({ byHand: null, level: null })).toBe('good');
  expect(watchedLine({ watched: 2.5, of: 10 })).toBe('Watched 2.5 of the last 10');
  expect(watchedLine({ watched: null, of: null })).toBe('Nothing to go by yet');
});
test('what someone may ask for, and why it changed', () => {
  const moved = { run: '', way: 'more' as const, from: { movie: 5, tv: 0 }, to: { movie: 6, tv: 0 }, watched: 4, of: 5, at: '', done: true };
  expect(earned({ moved })).toBe('You watched 4 of the last 5 you asked for, so you got one more.');
  expect(earned({ moved: { ...moved, way: 'less', to: { movie: 3, tv: 0 }, watched: 0 } })).toBe('You watched 0 of the last 5 you asked for, so you got 2 less. Watch what you ask for and it goes up again.');
  expect(earned({ moved: null })).toBeUndefined();
  expect([days(7), days(1), days(0)]).toEqual(['every 7 days', 'every day', 'in all']);
});
test('a block that something else does now is not offered, only kept', () => {
  const one = { steps: [made('person', { id: 'p' }), made('limit', { id: 'l' })], about: undefined };
  expect(fits(one, { after: 'p' }, all).map(({ id }) => id)).not.toContain('limit');
  expect(fits(one, { after: 'p' }, all).map(({ id }) => id)).toContain('more-quota');
  expect(others(one, one.steps[1]!, all).map(({ id }) => id)).toContain('limit');
});
test('steps that do nothing wait until they do, and only while it is on', () => {
  const queue = came('queue'), steps = queue.steps.slice(0, 1), next = laid(queue, { steps });
  expect(halfway(queue)).toBe(false);
  expect(halfway(next)).toBe(true);
  expect(said(next, runs)).toBe('It doesn’t do anything yet. Until then it goes on as it was.');
  expect(halfway(laid(queue, { steps, on: false }))).toBe(false);
});
test('what Coast can’t do follows the steps, and what the server says beside it stays', () => {
  const share = came('unwatched', { steps: [made('request'), made('remove')], cannot: ['Coast can’t do “Remove it” yet. It leaves that step out.', 'No service.'] });
  expect(laid(share, { steps: [made('request'), made('approve')] }).cannot).toEqual(['No service.']);
  expect(laid(share, { on: false }).cannot).toBe(share.cannot);
});
test('a change leaves the steps before it alone, so there is a way back', () => {
  const { steps } = came('queue'), kept = JSON.stringify(steps), { steps: next, came: added } = changed(steps, (list) => put(list, { after: 'request' }, 'hours'));
  expect(JSON.stringify(steps)).toBe(kept);
  expect(find(next, added.id)).toBeDefined();
  expect(changed(next, (list) => take(list, added.id)).steps).toEqual(steps);
});
test('what can come in at a place', () => {
  const queue = came('queue'), some = fits(queue, { after: 'request' }, all).map(({ id }) => id);
  expect(some).toContain('approve');
  expect(some).not.toContain('request');
  expect(some).not.toContain('remove');
  expect(fits(queue, { after: 'gone' }, all)).toEqual([]);
});
test('a task is timed and waits until it’s quiet, and nothing else', () => {
  const library = task('library'), [start, job] = library.steps;
  expect(fits(library, { after: start!.id }, all).map(({ id }) => id)).toEqual(['until-quiet']);
  expect(fits(library, { after: job!.id }, all)).toEqual([]);
  const quiet = made('until-quiet'), waits = { ...library, steps: [start!, quiet, job!] };
  expect(fits(waits, { after: start!.id }, all)).toEqual([]);
  expect(few(waits).map(({ option }) => option.id)).toEqual(['often', 'full', 'streams', 'latest']);
  expect([start!, quiet, job!].map((step) => goes(waits, step))).toEqual([false, true, false]);
  expect(others(library, start!, all)).toEqual([]);
  expect([start!, quiet, job!].map((step) => fixed(library, step))).toEqual([false, false, true]);
  const backup = task('backup'), [time] = backup.steps;
  expect(fixed(backup, time!)).toBe(false);
  expect(few(backup).map(({ label }) => label)).toEqual(['Every day at', 'Time zone']);
  expect([short(start!), short(time!)]).toEqual(['Every hour, all of it every 24 hours', 'At 03:30, Amsterdam']);
});
test('a copy of a task is one of your own, with the same timing', () => {
  const steps = [...task('library').steps, ...task('backup').steps].filter(({ block }) => block !== 'job');
  expect(starts(all).map(({ id }) => id)).not.toContain('scan');
  expect(ownSteps(steps).map(({ block, set }) => [block, set])).toEqual([['every', { often: 'hour' }], ['time', { often: 'day', at: '03:30' }]]);
  expect(ownSteps(ready()[0]!.steps)).toEqual(ready()[0]!.steps);
});
test('another block for a step has the same ways on', () => {
  const queue = came('queue'), quota = flat(queue.steps).find(({ block }) => block === 'quota')!, some = others(queue, quota, all).map(({ id }) => id);
  expect(some).toContain('started');
  expect(some).not.toContain('habit');
  expect(goes(queue, queue.steps[0]!)).toBe(false);
});
test('a timing that is none of the choices is one of them for as long as it is set', () => {
  const often = blockOf('every').options![0]!;
  expect(choicesOf(often, '45-minutes', all)[0]).toEqual({ value: '45-minutes', label: '45 minutes' });
  expect(choicesOf(often, 'hour', all).filter(({ value }) => value === 'hour')).toHaveLength(1);
});
test('only what fits is taken from a field', () => {
  const days = blockOf('quiet').options![0]!, time = blockOf('until').options![0]!;
  expect(['', '0', '1', '365', '366', '1.5'].map((typed) => takes(days, typed))).toEqual([false, false, true, true, false, false]);
  expect(['18:00', '24:00', ''].map((typed) => takes(time, typed))).toEqual([true, false, false]);
});
test('an admin answers what asks an admin, and nobody else’s question', () => {
  const some = [came('more'), came('unwatched'), came('queue', { how: 'ask' })];
  expect(forAdmins({ automationId: 'more', step: 'admin' }, some)).toBe(true);
  expect(forAdmins({ automationId: 'unwatched', step: 'keep' }, some)).toBe(false);
  expect(forAdmins({ automationId: 'queue', step: 'approve' }, some)).toBe(true);
  expect(forAdmins({ automationId: 'gone', step: 'admin' }, some)).toBe(false);
});

test('every task of Coast can be chosen in "Run a task", or its automation could not be saved', () => {
  const known = new Set(jobs.map(({ value }) => value));
  expect(tasks.filter(({ which }) => !known.has(which)).map(({ id }) => id)).toEqual([]);
});

test('what an event starts is told apart, so nothing offers a copy of it', () => {
  const own = tasks.map(({ id }) => taskOf(id, { on: true }));
  expect(own.filter(byEvent).map(({ id }) => id)).toEqual(['letters', 'hooks', 'access', 'follows', 'reports', 'notices']);
});
