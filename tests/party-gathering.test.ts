import { afterEach, beforeEach, expect, setSystemTime, test } from 'bun:test';
import { cameIn, comingAlong, forgetGathering, gather, heardFrom, movedParty, needsLower, startAfresh, type Here, type Now } from '#lib/playback/synced/gathering.server.js';

const start = Date.parse('2026-12-28T03:00:00Z');
let now = start;
const at = (seconds: number) => { now = start + seconds * 1000; setSystemTime(new Date(now)); };
beforeEach(() => at(0));
afterEach(() => { forgetGathering('room'); setSystemTime(); });

const says = (userId: string, positionSeconds: number, revision = 1) => heardFrom('room', userId, { positionSeconds, revision });
const here = (...people: (string | [string, Partial<Here>])[]): Here[] => people.map(person => typeof person === 'string' ? { userId: person, buffering: false, unavailable: false } : { userId: person[0], buffering: false, unavailable: false, ...person[1] });
const place = (positionSeconds: number, extra: Partial<Now> = {}): Now => ({ revision: 1, positionSeconds, paused: false, waiting: false, ...extra });
const loads = (user: string): [string, Partial<Here>] => [user, { buffering: true }];

test('the party stops for someone who loads, and goes back to where they are', () => {
  says('ann', 100); says('ben', 97);
  expect(gather('room', here('ann', loads('ben')), place(100))).toEqual({ waits: true, awaited: ['ben'], positionSeconds: 97 });
});

test('someone who fell behind without loading takes the party back as well, and a little is left to the player', () => {
  says('ann', 100); says('ben', 98.8);
  expect(gather('room', here('ann', 'ben'), place(100))).toEqual({ waits: false });
  says('ben', 95);
  expect(gather('room', here('ann', 'ben'), place(100))).toEqual({ waits: true, awaited: ['ben'], positionSeconds: 95 });
});

test('a place somebody said a moment ago has moved on with the film, unless they load', () => {
  says('ann', 100); says('ben', 100); at(2.5); says('ann', 102.5);
  expect(gather('room', here('ann', 'ben'), place(102.5))).toEqual({ waits: false });
  expect(gather('room', here('ann', loads('ben')), place(102.5))).toEqual({ waits: true, awaited: ['ben'], positionSeconds: 100 });
});

test('what a busy server gets to late does not make anybody late', () => {
  // Ben stood where the party was, and Coast only handled that 4.5 seconds later.
  says('ann', 100); heardFrom('room', 'ben', { positionSeconds: 95.5, revision: 1, measuredAt: Date.now() - 4_500 });
  expect(gather('room', here('ann', 'ben'), place(100))).toEqual({ waits: false });
  // Whoever is really behind still is.
  heardFrom('room', 'ben', { positionSeconds: 91, revision: 1, measuredAt: Date.now() - 4_500 });
  expect(gather('room', here('ann', 'ben'), place(100))).toMatchObject({ waits: true, awaited: ['ben'], positionSeconds: 95.5 });
  // A device's clock that is far off is only believed so far, and never about what is still to come.
  heardFrom('room', 'ben', { positionSeconds: 80, revision: 1, measuredAt: 0 });
  expect(gather('room', here('ann', 'ben'), place(100)).positionSeconds).toBe(90);
  heardFrom('room', 'ben', { positionSeconds: 95, revision: 1, measuredAt: Date.now() + 60_000 });
  expect(gather('room', here('ann', 'ben'), place(100)).positionSeconds).toBe(95);
});

test('it goes on once everybody stands at that place with something to play', () => {
  const waiting = place(97, { revision: 2, waiting: true });
  says('ann', 100, 1); says('ben', 97, 2);
  expect(gather('room', here('ann', 'ben'), waiting)).toEqual({ waits: true, awaited: ['ann'] });
  says('ann', 97.1, 2);
  expect(gather('room', here('ann', loads('ben')), waiting).waits).toBe(true);
  expect(gather('room', here('ann', 'ben'), waiting).waits).toBe(false);
});

test('a place from before somebody chose another one takes nobody back', () => {
  says('ann', 900, 2); says('ben', 100, 1);
  expect(gather('room', here('ann', 'ben'), place(900, { revision: 2 }))).toEqual({ waits: false });
  expect(gather('room', here('ann', loads('ben')), place(900, { revision: 2 }))).toEqual({ waits: true, awaited: ['ben'], positionSeconds: 900 });
});

test('nobody waits for someone who joins midway until they are there', () => {
  says('ann', 100); cameIn('room', 'ben', true); says('ben', 0);
  expect(gather('room', here('ann', loads('ben')), place(100)).waits).toBe(false);
  expect(comingAlong('room', 'ben')).toBe(true);
  at(4); says('ann', 104); says('ben', 103.5);
  expect(gather('room', here('ann', 'ben'), place(104)).waits).toBe(false);
  // A player often loads once more just after it arrived.
  at(6); says('ann', 106); says('ben', 104);
  expect(gather('room', here('ann', loads('ben')), place(106)).waits).toBe(false);
  for (const second of [8, 10, 13]) { expect(comingAlong('room', 'ben')).toBe(true); at(second); says('ann', 100 + second); says('ben', 100 + second); gather('room', here('ann', 'ben'), place(100 + second)); }
  expect(comingAlong('room', 'ben')).toBe(false);
  at(15); says('ann', 115); says('ben', 113);
  expect(gather('room', here('ann', loads('ben')), place(115))).toEqual({ waits: true, awaited: ['ben'], positionSeconds: 113 });
});

test('someone who was away or is far behind comes to the party', () => {
  says('ann', 100); says('ben', 100);
  at(60); says('ann', 160); says('ben', 100);
  expect(gather('room', here('ann', 'ben'), place(160)).waits).toBe(false);
  expect(comingAlong('room', 'ben')).toBe(true);
  cameIn('room', 'ben', false); says('ben', 120);
  expect(gather('room', here('ann', 'ben'), place(160)).waits).toBe(false);
  expect(comingAlong('room', 'ben')).toBe(true);
});

test('a line that stops the party three times gets a lower bitrate, and after three more nobody waits for it', () => {
  const stop = (second: number) => { at(second); says('ann', second); says('ben', second - 1); return gather('room', here('ann', loads('ben')), place(second)).waits; };
  expect([20, 30].map(stop)).toEqual([true, true]);
  expect(needsLower('room', 'ben')).toBe(false);
  expect(stop(40)).toBe(true);
  expect([needsLower('room', 'ben'), needsLower('room', 'ann')]).toEqual([true, false]);
  // The others play on while the new stream loads.
  expect(stop(50)).toBe(false);
  for (const second of [52, 57]) { at(second); says('ann', second); says('ben', second); gather('room', here('ann', 'ben'), place(second)); }
  expect(comingAlong('room', 'ben')).toBe(false);
  expect([60, 70, 80].map(stop)).toEqual([true, true, true]);
  for (const second of [82, 87]) { at(second); says('ann', second); says('ben', second); gather('room', here('ann', 'ben'), place(second)); }
  expect(stop(90)).toBe(false);
  startAfresh('room');
  expect(stop(100)).toBe(true);
});

test('loading after a jump, or all at once, says nothing about a line', () => {
  for (const second of [20, 30, 40, 50]) {
    at(second); movedParty('room'); says('ann', second); says('ben', second);
    gather('room', here('ann', loads('ben')), place(second));
  }
  for (const second of [70, 80, 90, 100]) { at(second); says('ann', second); says('ben', second); gather('room', here(loads('ann'), loads('ben')), place(second)); }
  expect([needsLower('room', 'ann'), needsLower('room', 'ben')]).toEqual([false, false]);
});

test('someone whose player gave up is not waited for, unless nobody can play', () => {
  expect(gather('room', here('ann', ['ben', { unavailable: true }]), place(5)).waits).toBe(false);
  expect(gather('room', here(['ann', { unavailable: true }]), place(5))).toEqual({ waits: true, awaited: ['ann'] });
  expect(gather('room', [], place(5)).waits).toBe(false);
});

test('a browser that does not say where it is only counts as loading or not', () => {
  heardFrom('room', 'ann', {}); heardFrom('room', 'ben', {});
  expect(gather('room', here('ann', loads('ben')), place(50))).toEqual({ waits: true, awaited: ['ben'], positionSeconds: 50 });
  expect(gather('room', here('ann', 'ben'), place(50, { waiting: true })).waits).toBe(false);
});
