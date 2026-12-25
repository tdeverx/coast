import { expect, test } from 'bun:test';
import { scrolled, whenStill } from './pointed';

const node = (...inside: unknown[]) => { const me = { contains: (other: unknown) => other === me || inside.includes(other) }; return me as unknown as Node; };

test('what scrolls past is answered when the scroll ends, and only the last of it', async () => {
  const one = node(), two = node(), apart = node(), list = node(one, two), said: string[] = [];
  whenStill(one, () => said.push('before'));
  scrolled(list);
  const off = whenStill(one, () => said.push('one'));
  whenStill(apart, () => said.push('apart'));
  off();
  whenStill(two, () => said.push('two'));
  await Bun.sleep(60); scrolled(list); await Bun.sleep(60);
  expect(said).toEqual(['before', 'apart']);
  await Bun.sleep(80);
  expect(said).toEqual(['before', 'apart', 'two']);
});
