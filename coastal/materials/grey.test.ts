import { expect, test } from 'bun:test';
import { greyed, isMarked, unmarked } from './grey';

test('the mark goes on once and comes off again, whatever the address', () => {
  for (const src of ['/a.jpg', '/a.jpg?size=card', 'https://pictures.test/a.jpg?tag=1&index=0', 'data:image/png;base64,AAAA']) {
    expect(isMarked(src)).toBe(false); expect(isMarked(greyed(src))).toBe(true);
    expect(greyed(greyed(src))).toBe(greyed(src)); expect(unmarked(greyed(src))).toBe(src); expect(unmarked(src)).toBe(src);
  }
});
