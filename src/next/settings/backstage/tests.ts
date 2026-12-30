// How Backstage says what a speed test found.
import type { BenchmarkRun } from '#lib/benchmarks/model.js';
import { day, lately, time } from '../../when';

const names: Record<string, string> = { 'Database round trip': 'Ask the database', 'Collection membership and page': 'Open a page of the library', 'Collection assessment': 'Work out what you have', 'Journal 6000 events': 'Lay out a long history' };
const went: Record<string, string> = {
  'benchmark-busy': 'Another test was going', 'administrator-unavailable': 'Who started it is no admin any more', 'workload-changed': 'Coast was updated in between', 'job-lease-lost': 'It was taken over', 'workload-deadline': 'It took too long',
  'statement-timeout': 'The database took too long', 'probe-failed': 'One of its steps failed', 'job-ended': 'It was cut off', interrupted: 'It was cut off', restarted: 'It had to start again', 'dataset-changed': 'Something changed in the library meanwhile', cancelled: 'It was cancelled',
};
const ms = (value: number) => `${value < 10 ? value.toFixed(1) : Math.round(value)} ms`;
const states = { queued: 'Waits for its turn', running: 'Going on', completed: undefined, failed: 'Failed', cancelled: 'Cancelled' } as const;
/** `Today at 14:20`. */
export const whenOf = ({ createdAt }: Pick<BenchmarkRun, 'createdAt'>, now = new Date()) => { const said = lately(createdAt, now).replace(/^on /, ''); return `${said[0]!.toUpperCase()}${said.slice(1)} at ${time(createdAt)}`; };
export const stateOf = ({ state, measurements }: Pick<BenchmarkRun, 'state' | 'measurements'>) => states[state] ?? (measurements ? `${(measurements.wallMs / 1000).toFixed(1)} s` : undefined);
export const troubleOf = ({ errors }: Pick<BenchmarkRun, 'errors'>) => [...new Set(errors.map((one) => went[one] ?? 'Something went wrong'))].join(', ') || undefined;
/** What each step took, and how that is next to the last test it can be compared with. */
export const stepsOf = ({ measurements, comparisons }: Pick<BenchmarkRun, 'measurements' | 'comparisons'>, now = new Date()) => Object.entries(measurements?.probes ?? {}).map(([id, { medianMs }]) => {
  const other = comparisons?.[id], much = Math.round(Math.abs(other?.percent ?? 0));
  return { id, name: names[id] ?? id, took: ms(medianMs), than: other && (much < 1 ? `As fast as on ${day(other.createdAt, now)}` : `${much}% ${other.percent > 0 ? 'slower' : 'faster'} than on ${day(other.createdAt, now)}`) };
});
export const memoryOf = ({ measurements }: Pick<BenchmarkRun, 'measurements'>) => (measurements ? `${Math.round(measurements.peakObservedRss / 1024 / 1024)} MB` : undefined);
