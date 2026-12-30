import { expect, test } from 'bun:test';
import { writeAs } from 'coastal/plain';
import type { TaskControlCommand } from '../src/lib/providers/task-control';
import { asking, askFor } from '../src/next/requests/asking';
import { doneOf, everyOne, lotsOf, mayOf, waitOf, whenOf, whereOf, wrongOf, type Job } from '../src/next/settings/backstage/jobs';
import { sayOf } from '../src/next/settings/backstage/missed';
import { stateOf, stepsOf, troubleOf } from '../src/next/settings/backstage/tests';
import { nameOf, whyOf } from '../src/next/settings/backstage/unmatched';

writeAs('en-GB');
const at = (hour: number, minute = 0, day = 30) => new Date(2026, 11, day, hour, minute), now = at(14);
const job = (more: Partial<Job>): Job => ({ id: 'a', kind: 'trakt.export', state: 'pending', attempts: 0, lastError: null, taskCount: 1, ...more });

test('a job that is tried again says why it failed and when it goes on', () => {
  const again = job({ attempts: 1, lastError: 'Trakt did not answer.', waitingReason: 'retry-backoff', nextAttemptAt: at(14, 12) });
  expect([wrongOf(again), waitOf(again), whenOf(again, now)]).toEqual(['Trakt did not answer', 'It tries again by itself', 'In 12m']);
  const waits = job({ waitingReason: 'account-order', blockingAction: { id: 'b', kind: 'trakt.import', state: 'failed' }, nextAttemptAt: at(13) });
  expect([wrongOf(waits), waitOf(waits), whenOf(waits, now)]).toEqual([undefined, 'After “Import Trakt tracking”, which failed', undefined]);
  expect(waitOf(job({ waitingReason: 'retry-backoff' }))).toBe('Until its time comes');
  const failed = job({ state: 'failed', attempts: 5, lastError: 'Access denied', updatedAt: at(9, 5) });
  expect([wrongOf(failed), waitOf(failed), whenOf(failed, now)]).toEqual(['Access denied', undefined, '09:05']);
});
test('what needs a look comes first, and says whose it is only while it is one', () => {
  const jobs = [job({ state: 'running' }), job({ kind: 'waits' }), job({ kind: 'keeps failing', attentionCount: 1 }), job({ state: 'failed' }), job({ state: 'succeeded', taskCount: 0 })];
  expect(lotsOf(jobs).map(({ id, jobs }) => [id, jobs.length])).toEqual([['failed', 2], ['waiting', 1], ['going', 1]]);
  expect([1, 12].map((taskCount) => whereOf(job({ taskCount, connectionLabel: 'Trakt · rowan' })))).toEqual(['Trakt, rowan', 'Trakt, 12 jobs']);
});
test('what can be done about a job', () => {
  expect([job({}), job({ attempts: 2 }), job({ attempts: 2, taskCount: 3 }), job({ state: 'failed' }), job({ state: 'running' })].map(mayOf)).toEqual([['promote', 'cancel'], ['retry', 'promote', 'cancel'], ['promote', 'cancel'], ['retry', 'cancel'], []]);
  expect(doneOf('retry', { updated: 1, skipped: 0 })).toEqual({ title: '1 job is tried again', line: undefined });
  expect(doneOf('cancel', { updated: 12, skipped: 1 })).toEqual({ title: '12 jobs cancelled', line: '1 job stayed as it was' });
  expect(doneOf('retry', { updated: 0, skipped: 0 }).title).toBe('Nothing changed');
});
test('all of a kind are done in parts, and what broke off goes on without doing any twice', async () => {
  const sent: string[] = [], left = [100, 30]; let breaks = true, made = 0;
  const answer = (id: string, more: Partial<TaskControlCommand>): TaskControlCommand => ({ id, kind: 'trakt.export', instanceId: null, action: 'retry', revision: 0, status: 'incomplete', updated: 0, skipped: 0, total: 0, remaining: 0, hasMore: false, blocked: false, error: null, compacted: false, ...more });
  const go = everyOne({ kind: 'trakt.export', instanceId: null, action: 'retry' }, async (path, body) => {
    sent.push(path);
    if (path === 'queue/tasks/retry') return answer((body as { commandId: string }).commandId, { hasMore: left.length > 1 });
    const id = path.split('/')[2]!;
    if (breaks) { breaks = false; return answer(id, { updated: 40, revision: 41, error: 'This task action was interrupted.', hasMore: true }); }
    const updated = left.shift()!;
    return answer(id, { status: 'complete', updated, hasMore: left.length > 0 });
  }, () => `c${++made}`);
  await expect(go()).rejects.toThrow('interrupted');
  expect(await go()).toEqual({ updated: 130, skipped: 0 });
  expect(sent).toEqual(['queue/tasks/retry', 'queue/task-commands/c1/resume', 'queue/task-commands/c1/resume', 'queue/tasks/retry', 'queue/task-commands/c2/resume']);
});
test('those that failed are cancelled without those that wait', async () => {
  const sent: object[] = [];
  await everyOne({ kind: 'x', instanceId: null, action: 'cancel', state: 'failed' }, async (_, body) => { sent.push(body); return { status: 'complete', updated: 1, skipped: 0 } as TaskControlCommand; }, () => 'c')();
  expect(sent).toEqual([{ kind: 'x', instanceId: null, state: 'failed', commandId: 'c' }]);
});
test('jobs that can’t be changed are not asked for again and again', async () => {
  let asked = 0;
  const go = everyOne({ kind: 'x', instanceId: null, action: 'retry' }, async () => { asked++; return { status: 'complete', updated: 0, skipped: 100, hasMore: true } as TaskControlCommand; }, () => 'c');
  expect(await go()).toEqual({ updated: 0, skipped: 100 });
  expect(asked).toBe(1);
});
test('what a member misses, and what became of asking', () => {
  const miss = (more: object) => sayOf({ reason: 'planned', availability: 'unavailable', requests: [], title: 'Night Ferry', neededTitle: 'Night Ferry', ...more } as Parameters<typeof sayOf>[0]);
  expect(miss({})).toBe('In their Later, not asked for');
  expect(miss({ reason: 'next', title: 'Tidewater', neededTitle: 'Part 3', availability: 'unknown', requests: [{ id: 'r', state: 'approved' }] })).toBe('Tidewater, next for them, may be here after all, on its way');
});
test('a title without a match is named by where it stands', () => {
  expect(nameOf({ title: 'Part 4', showTitle: 'Tidewater', season: 1, episode: 4 })).toBe('Tidewater S01E04');
  expect(nameOf({ title: 'Low Sun', showTitle: null, season: null, episode: null })).toBe('Low Sun');
  expect(whyOf({ reason: 'missing-tmdb-season' })).toBe('TMDB doesn’t have this season');
  expect(whyOf({ reason: 'something new' })).toBe('Coast found no title that is surely this one');
});
test('what a speed test found, next to the one before', () => {
  const probe = (medianMs: number) => ({ samplesMs: [medianMs], medianMs, p95Ms: medianMs, rows: 1 }), createdAt = at(9, 0, 3).toISOString();
  const run = { measurements: { wallMs: 1840, probes: { 'Database round trip': probe(0.42), 'Collection assessment': probe(120.4), New: probe(12) } }, comparisons: { 'Database round trip': { previousId: 'b', createdAt, percent: -20.4 }, 'Collection assessment': { previousId: 'b', createdAt, percent: 0.3 } } } as unknown as Parameters<typeof stepsOf>[0];
  expect(stepsOf(run, now).map(({ name, took, than }) => [name, took, than])).toEqual([['Ask the database', '0.4 ms', '20% faster than on 3 December'], ['Work out what you have', '120 ms', 'As fast as on 3 December'], ['New', '12 ms', undefined]]);
  expect(stateOf({ state: 'completed', measurements: run.measurements })).toBe('1.8 s');
  expect(troubleOf({ errors: ['job-ended', 'interrupted'] })).toBe('It was cut off');
});
test('asking for an episode opens its show with the season picked', () => {
  const opened: unknown[] = [], before = asking.open;
  asking.open = (...what) => opened.push(what);
  try { for (const kind of ['episode', 'season', 'show'] as const) askFor({ id: kind, kind, seasonNumber: 2 }); } finally { asking.open = before; }
  expect(opened).toEqual([['episode', { seasons: [2] }], ['season', { seasons: [2] }], ['show', undefined]]);
});
