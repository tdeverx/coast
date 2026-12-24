import { expect, test } from 'bun:test';
import { flat, passed, type FlowStep } from './flow';

const steps: FlowStep[] = [{ id: 'start' }, { id: 'check', ways: [{ id: 'yes', label: 'Yes', steps: [{ id: 'send' }] }, { id: 'no', label: 'Otherwise', steps: [{ id: 'ask', ways: [{ id: 'ok', label: 'Fine', steps: [{ id: 'late' }] }] }] }] }];

test('every step, from the top down', () => expect(flat(steps).map(({ id }) => id)).toEqual(['start', 'check', 'send', 'ask', 'late']));
test('what is passed follows the ways that were taken', () => {
  expect([...passed(steps, ['check/yes'])]).toEqual(['start', 'check', 'check/yes', 'send']);
  expect([...passed(steps, ['check/no'])]).toEqual(['start', 'check', 'check/no', 'ask']);
  expect([...passed(steps, ['check/no', 'ask/ok'])]).toEqual(['start', 'check', 'check/no', 'ask', 'ask/ok', 'late']);
});
