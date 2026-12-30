import { expect, test } from 'bun:test';
import { writeAs } from 'coastal/plain';
import type { BackupStatus } from '../src/lib/backups/model';
import type { RunningView } from '../src/lib/server/automations/running.server';
import { shortly } from '../src/next/settings/backstage/backups';
import { comes, rowsOf } from '../src/next/settings/backstage/runs';

writeAs('en-GB');
const at = (hour: number, minute = 0, day = 30) => new Date(2026, 11, day, hour, minute).toISOString(), now = at(14);
const view = (more: Partial<RunningView>): RunningView => ({ now, developer: false, going: [], failed: [], next: [], waiting: 0, ...more });

test('what failed stands on top, then what goes on, for how long and how far', () => {
  const opened: string[] = [];
  const rows = rowsOf(view({
    failed: [{ id: 'trakt', name: 'Trakt', icon: 'history', at: at(13, 35), line: 'Trakt did not answer.' }, { id: 'backup', name: 'Backup', icon: 'save', at: at(3, 30, 29), line: '' }],
    going: [
      { id: 'library', name: 'Library and history', icon: 'library', since: at(13, 48), done: 4210, of: 9800, line: 'Scanning · 4210 of 9800', hand: false },
      { id: 'streams', name: 'Server streams', icon: 'server', since: at(12, 30), line: 'Importing · 12', accounts: 3, hand: false },
      { id: 'taste', name: 'Work out matches', icon: 'sparkle', since: now, done: 0, of: 40, hand: true },
    ],
  }), (id) => opened.push(id));
  expect(rows.map(({ title, line, done, tone }) => [title, line, done, tone])).toEqual([
    ['Trakt', 'Failed at 13:35: Trakt did not answer', undefined, 'danger'],
    ['Backup', 'Failed yesterday', undefined, 'danger'],
    ['Library and history', '12m, 4,210 of 9,800', 4210 / 9800, undefined],
    ['Server streams', '1h 30m, Importing, 12, 3 accounts', undefined, undefined],
    ['Work out matches', 'Just started', 0, undefined],
  ]);
  // One can have failed for somebody and go on for somebody else.
  expect(new Set(rows.map(({ id }) => id)).size).toBe(rows.length);
  rows[0].open!();
  expect(opened).toEqual(['trakt']);
});
test('when something comes', () => {
  expect([now, at(14, 12), at(17, 10), at(3, 30, 31)].map((when) => comes(when, now))).toEqual(['Any moment', 'In 12m', '17:10', 'Tomorrow at 03:30']);
});
test('how it stands with the backups, in a few words', () => {
  const of = (more: Partial<BackupStatus>, recipient = 'x') => shortly({ available: true, policy: { enabled: true, time: '03:30', timeZone: 'UTC', keep: 14, recipient }, state: 'completed', attemptedAt: null, error: null, latest: null, ...more });
  expect([of({}, ''), of({ available: false }), of({}), of({ state: 'running' }), of({ state: 'failed' })]).toEqual(['Not set up', 'Not set up', 'None yet', 'Being made', 'The last one failed']);
});
