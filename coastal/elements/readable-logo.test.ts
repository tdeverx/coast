import { expect, test } from 'bun:test';
import type { Colour } from '../materials/readable';
import { readableOn } from './readable-logo';

const white: Colour = [1, 1, 1, 1], black: Colour = [0, 0, 0, 1];
const colours: Record<string, number[]> = { '.': [0, 0, 0, 0], k: [0, 0, 0, 255], w: [255, 255, 255, 255], r: [229, 9, 20, 255], y: [255, 196, 0, 255] };
/** A logo drawn in letters, on a dark page or on a light one, and how it comes back. `o`: open. */
function drawn(lines: string[], day = false) {
  const pixels = new Uint8ClampedArray(lines.join('').split('').flatMap((one) => colours[one]!)), came = day ? readableOn(pixels, lines[0]!.length, black, white) : readableOn(pixels, lines[0]!.length, white, black);
  const back = Array.from({ length: pixels.length / 4 }, (_, i) => { const one = [...pixels.slice(i * 4, i * 4 + 4)]; return one[3] === 0 ? '.' : Object.entries(colours).find(([, colour]) => colour.every((part, at) => part === one[at]))?.[0] ?? '?'; }).join('');
  return { came, back: back.match(new RegExp(`.{${lines[0]!.length}}`, 'g')) };
}
test('a black logo is white on a dark page and stays black on a light one', () => {
  const logo = ['.....', '.kkk.', '.k.k.', '.....'];
  expect(drawn(logo)).toEqual({ came: 'changed', back: ['.....', '.www.', '.w.w.', '.....'] });
  expect(drawn(logo, true)).toEqual({ came: 'kept', back: logo });
});
test('a red one stays red, and only the black beside it changes', () => {
  expect(drawn(['.....', '.rrr.', '.....']).came).toBe('kept');
  expect(drawn(['.......', '.rrr.k.', '.rwr.k.', '.rrr.k.', '.......']).back).toEqual(['.......', '.rrr.w.', '.rwr.w.', '.rrr.w.', '.......']);
});
test('what a dark drawing goes round is left open, and so are white letters in a black box', () => {
  expect(drawn(['.....', '.kkk.', '.kwk.', '.kkk.', '.....']).back).toEqual(['.....', '.www.', '.w.w.', '.www.', '.....']);
});
test('black letters in a yellow box stay as they are, by day too', () => {
  const logo = ['.....', '.yyy.', '.yky.', '.yyy.', '.....'];
  expect(drawn(logo).came).toBe('kept'); expect(drawn(logo, true).came).toBe('kept');
});
test('a whole picture is no logo', () => { expect(drawn(['www', 'wkw']).came).toBe('none'); });
