import { expect, test } from 'bun:test';
import { colourIn, coloursOf, madeOf, roomFor } from './signs';

const of = (...parts: [colour: [number, number, number, number?], many: number][]) => parts.flatMap(([[red, green, blue, there = 255], many]) => Array.from({ length: many }, () => [red, green, blue, there]).flat());
test('a logo of one colour can be drawn in another, whatever that colour is', () => {
  expect(madeOf(of([[0, 0, 0], 90], [[0, 0, 0, 0], 300]))).toEqual({ colour: undefined, plain: true, carved: false });
  const yellow = madeOf(of([[255, 232, 31], 100]));
  expect(yellow.plain).toBe(true); expect(yellow.colour!.map(Math.round)).toEqual([255, 232, 31]);
});
test('white letters in a red box keep the box, and the colour is red', () => {
  const box = madeOf(of([[237, 29, 36], 60], [[255, 255, 255], 40]));
  expect(box).toMatchObject({ plain: false, carved: true }); expect(box.colour!.map(Math.round)).toEqual([237, 29, 36]);
});
test('a picture gives a colour that is neither glaring nor lost, and nothing to read gives grey', () => {
  for (const pixels of [of([[250, 240, 40], 50]), of([[30, 4, 6], 50]), []]) { const [red, green, blue] = colourIn(pixels), light = (red * 0.299 + green * 0.587 + blue * 0.114) / 255; expect(light).toBeGreaterThan(0.1); expect(light).toBeLessThan(0.45); }
});
test('a long logo is as wide as the room, and a square one does not fill it', () => {
  expect(roomFor(400, 40, 200, 100)).toEqual({ width: 200, height: 20 });
  const square = roomFor(300, 300, 200, 100); expect(square.width).toBe(square.height); expect(square.height).toBeLessThanOrEqual(100);
});
test('a strong logo gives its ball the colour, and a golden one leaves that to the picture and stays gold', () => {
  const blue = of([[30, 60, 160], 100]);
  const red = coloursOf(madeOf(of([[237, 29, 36], 60], [[255, 255, 255], 40])), blue), gold = coloursOf(madeOf(of([[224, 203, 138], 100])), blue), black = coloursOf(madeOf(of([[0, 0, 0], 100])), blue);
  expect(red.colour.map(Math.round)).toEqual([237, 29, 36]); expect(red.ink).toBeUndefined();
  expect(gold.colour[2]).toBeGreaterThan(gold.colour[0]); expect(gold.ink).toBeUndefined();
  expect(black.colour).toEqual(gold.colour); expect(black.ink).toEqual([255, 255, 255]);
});
