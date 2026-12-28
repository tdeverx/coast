import { expect, test } from 'bun:test';
import { columnsOf, drawnOf, type Halt, type StopLine } from './rails';

const rails: StopLine[] = ['main', 'one', 'two', 'three'].map((id) => ({ id, colour: id }));
const halt = (rail: string, y: number, meets: string[] = []): Halt => ({ rail, y, meets, passed: false });
const halts = [halt('one', 10), halt('main', 20), halt('main', 40, ['one']), halt('two', 60), halt('main', 80, ['two'])];

test('lines that are never there together share a column, and the first keeps its own', () => {
  const columns = columnsOf(rails, halts);
  expect([columns.get('main'), columns.get('one'), columns.get('two'), columns.has('three')]).toEqual([0, 1, 1, false]);
});
test('a line ends in a bend where it runs into another, and is ahead after where you are', () => {
  const all = drawnOf(rails, halts, columnsOf(rails, halts), { step: 10, turn: 5, here: 2 });
  expect(all.filter(({ colour, kind }) => colour === 'one' && kind !== 'dot')).toEqual([
    { kind: 'line', x: 15, y: 10, wide: 0, high: 25, colour: 'one', ahead: false },
    { kind: 'bend', x: 5, y: 35, wide: 10, high: 5, colour: 'one', ahead: false, left: true },
  ]);
  expect(all.find(({ colour, kind }) => colour === 'two' && kind === 'bend')?.ahead).toBe(true);
});
test('without stops there is nothing to draw', () => { expect(drawnOf(rails, [], columnsOf(rails, []), { step: 10, turn: 5, here: -1 })).toEqual([]); });
