import { expect, test } from 'bun:test';
import { holds } from './holds';

test('stays for as long as anyone needs it, and letting go twice counts once', () => {
  const set = new Map<string, string>();
  const node = { style: { setProperty: (name: string, value: string) => set.set(name, value), removeProperty: (name: string) => set.delete(name) } } as unknown as HTMLElement;
  const one = holds(node, 'scroll-snap-type', 'none'), other = holds(node, 'scroll-snap-type', 'none');
  one(); one();
  expect(set.get('scroll-snap-type')).toBe('none');
  other();
  expect(set.has('scroll-snap-type')).toBe(false);
});
