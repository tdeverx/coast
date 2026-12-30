import { expect, test } from 'bun:test';
import { whenCalm } from './vendor/scene/calm';

const shown = () => new Promise((done) => setTimeout(done));

test('what changes again and again before the screen shows it is drawn once', async () => {
  const drawn: number[] = [];
  let changes = 0;
  const ask = whenCalm(() => drawn.push(changes));
  // As a list does it: change something, wait until the page is up to date, measure, change again.
  for (let i = 0; i < 8; i++) { changes += 1; ask(); await Promise.resolve(); await (async () => { await null; })(); }
  await shown();
  expect(drawn).toEqual([8]);
});

test('it is drawn before the next task, and again for what changes after that', async () => {
  const order: string[] = [];
  const ask = whenCalm(() => { order.push('drawn'); });
  setTimeout(() => order.push('task'));
  ask();
  await shown();
  expect(order).toEqual(['drawn', 'task']);
  ask(); await shown();
  expect(order).toEqual(['drawn', 'task', 'drawn']);
});

test('what drawing itself changes is drawn too', async () => {
  let drawn = 0;
  const ask = whenCalm(() => { drawn += 1; if (drawn === 1) ask(); });
  ask(); await shown();
  expect(drawn).toBe(2);
});
