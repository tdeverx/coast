import { expect, test } from 'bun:test';
import { solidIn } from './solid';

/** A logo drawn in how solid it is: `#` all of it, `+` most of it, `-` a glow, `.` nothing. */
const there: Record<string, number> = { '.': 0, '-': 90, '+': 170, '#': 255 };
const drawn = (lines: string[], by = 1) => { const { left, top, width, height } = solidIn(lines.join('').split('').flatMap((one) => [255, 255, 255, Math.round(there[one]! * by)]), lines[0]!.length, lines.length); return [left, top, width, height]; };
const glowing = ['----------', '--######--', '--#----#--', '--######--', '----------', '..------..'];

test('a glow is not measured, only the lettering in it', () => expect(drawn(glowing)).toEqual([2, 1, 6, 3]));
test('one that is faint all over is measured like any other', () => expect(drawn(glowing, 0.3)).toEqual([2, 1, 6, 3]));
test('a reflection is not measured, though a few of its pixels are solid', () => {
  expect(drawn(['####..####', '####..####', '####..####', '++++..++++', '+###..++++', '----..----'])).toEqual([0, 0, 10, 3]);
});
test('a small line over the title counts', () => expect(drawn(['...####...', '----------', '##########', '##########'])).toEqual([0, 0, 10, 4]));
test('the thin foot of a letter counts to its end', () => expect(drawn(['###.....', '###.....', '###.....', '########', '########'])).toEqual([0, 0, 8, 5]));
test('the end of a thin outline in a glow counts, and the glow beside it does not', () => {
  expect(drawn(['######----', '-----+----', '-----+----', '-----+----', '######----'])).toEqual([0, 0, 6, 5]);
});
test('a title that lets a lot through counts under a small line that does not', () => {
  expect(drawn(['...####...', '...####...', '..........', '.++++++++.', '.+#++++++.', '.++++++++.'])).toEqual([1, 0, 8, 6]);
  expect(drawn(['...####...', '...####...', '..........', '##########', '##########', '++++..++++'])).toEqual([0, 0, 10, 5]);
});
test('nothing at all, or a whole picture, counts as a whole', () => {
  expect(drawn(['....', '....'])).toEqual([0, 0, 4, 2]);
  expect(drawn(['####', '####', '####'])).toEqual([0, 0, 4, 3]);
});
