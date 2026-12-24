import { expect, test } from 'bun:test';
import { clock, rowsAfter, saying, type Row } from './note';

test('time left reads like a clock', () => {
  expect([252, 60, 59, 0].map(clock)).toEqual(['4:12', '1:00', '0:59', '0:00']);
});
test('a count or a picture that changes is not a new thing to say', () => {
  const note = { id: 'party', title: 'Joss saved you a seat', left: 9 };
  expect(saying({ ...note, left: 8 })).toBe(saying(note));
  expect(saying({ ...note, title: 'You’re in' })).not.toBe(saying(note));
});

const row = (id: string, more: Partial<Row> = {}): Row => ({ note: { id, title: id }, here: true, open: true, ...more });
const ids = (rows: Row[]) => rows.map(({ note, here }) => (here ? note.id : `(${note.id})`));
test('a row that is gone leaves from where it stood', () => {
  expect(ids(rowsAfter([row('a'), row('b'), row('c')], [row('a').note, row('c').note]))).toEqual(['a', '(b)', 'c']);
  expect(ids(rowsAfter([row('a'), row('b')], [row('b').note]))).toEqual(['(a)', 'b']);
  expect(ids(rowsAfter([row('a'), row('b'), row('c')], [row('a').note]))).toEqual(['a', '(b)', '(c)']);
});
test('a new row starts as part of its neighbour, and one that comes back stays', () => {
  const [, fresh] = rowsAfter([row('a')], [row('a').note, row('b').note]);
  expect(fresh).toMatchObject({ here: false, open: false, fresh: true });
  expect(rowsAfter([row('a', { here: false, open: false })], [row('a').note])).toEqual([row('a')]);
});
