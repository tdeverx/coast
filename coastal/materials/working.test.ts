import { expect, test } from 'bun:test';
import { createTelemetry } from './liquid-glass/vendor/scene/telemetry';
import { hearGlass, working } from './working';

test('glass that is there and glass that comes are both heard, and timed only while somebody listens', () => {
  const first = { telemetry: createTelemetry({ enabled: false }) }, second = { telemetry: createTelemetry({ enabled: false }) };
  const gone = working(first), took: number[] = [], drew: number[] = [];
  expect(first.telemetry.timing).toBe(false);
  const deaf = hearGlass({ took: (ms) => took.push(ms), drew: (count) => drew.push(count) });
  const left = working(second);
  first.telemetry.worked(3);
  second.telemetry.worked(5);
  second.telemetry.frame(0, [1, 2]);
  expect([took, drew]).toEqual([[3, 5], [2]]);
  gone();
  expect(first.telemetry.timing).toBe(false);
  deaf();
  expect([second.telemetry.timing, second.telemetry.tracing]).toEqual([false, false]);
  left();
});
