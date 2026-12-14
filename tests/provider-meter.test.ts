import { expect, test } from 'bun:test';
import { providerMeter } from '../scripts/benchmarks/job-performance/provider-meter';

test('a saved SQL interval excludes later cleanup calls even before the next reset', () => {
  const meter = providerMeter();
  meter.count('begin');
  const result = meter.finish(1);
  meter.count('begin');
  meter.count('update');
  expect(result.jobs['outside-job']).toEqual({sql:1, families:{begin:1}});
  expect(meter.finish(3).jobs['outside-job'].sql).toBe(3);
});
