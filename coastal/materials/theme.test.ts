import { afterEach, expect, test } from 'bun:test';
import { plain } from '../tokens/materials';
import { drawn, lifted } from './materials';
import { apart, inkFor, leastInk, over, READS, type Colour } from './readable';
import { asAtNight, doing, theme, untouched } from './theme';

afterEach(() => { theme.primary = untouched; theme.secondary = untouched; theme.controls = untouched; theme.does = undefined; });

test('put back, both materials are the glass they were', () => {
  for (const name of ['glass', 'clear'] as const) {
    const first = drawn(name);
    expect(first.plain).toBeUndefined();
    expect(first.tint).toBeUndefined();
    theme.primary = theme.secondary = { ...untouched, kind: 'plain', opacity: 90 };
    expect(drawn(name).plain).toBeDefined();
    theme.primary = theme.secondary = { ...untouched };
    expect(drawn(name)).toEqual(first);
  }
});
test('each of the two is changed by itself', () => {
  theme.secondary = { ...untouched, kind: 'plain', blur: 12, opacity: 80 };
  expect(drawn('glass').plain).toMatchObject({ blur: 12, opacity: 80 });
  expect(drawn('clear').plain).toBeUndefined();
  theme.primary = { ...untouched, kind: 'plain', blur: 0, opacity: 70 };
  expect(drawn('clear').plain).toMatchObject({ blur: 0, opacity: 70 });
});
test('what comes up under a hand is a third one', () => {
  const clear = drawn('clear'), glass = drawn('glass');
  theme.controls = { ...untouched, kind: 'plain', opacity: 40 };
  expect(lifted().plain).toMatchObject({ opacity: 40 });
  expect(drawn('clear')).toEqual(clear);
  expect(drawn('glass')).toEqual(glass);
  theme.controls = untouched;
  theme.primary = { ...untouched, kind: 'plain' };
  expect(lifted().plain).toBeUndefined();
});
test('the edge, the light in it and the shadow go for glass and for a body the page draws', () => {
  const still = drawn('glass');
  theme.secondary = { ...untouched, border: 0 };
  expect(drawn('glass')).not.toEqual(still);
  theme.secondary = { ...untouched, kind: 'plain' };
  const { light } = drawn('glass').plain!;
  theme.secondary = { ...untouched, kind: 'plain', border: 0, gradient: 200, shadow: 0 };
  expect(drawn('glass').plain!.light).toMatchObject({ shine: 0, outline: 0, shadow: 0, sheen: light.sheen * 2 });
});
test('words on a colour take the ink that can be read on it, or none is sure', () => {
  const ink: Colour = [0.95, 0.95, 0.97, 1], dark: Colour = [0, 0, 0, 1], pink: Colour = [1, 0.44, 0.72, 1];
  expect(inkFor(ink, dark, dark, 75)).toBe('light');
  expect(inkFor(ink, dark, ink, 75)).toBe('dark');
  expect(inkFor(ink, dark, pink, 100)).toBe('dark');
  // Too thin to be sure of either: words go against the colour itself, and stay as they are where they do already.
  expect(inkFor(ink, dark, ink, 15)).toBe('dark');
  expect(inkFor(ink, dark, dark, 0)).toBeUndefined();
});
test('on a picture what is plain has its night colours by day, and glass stays', () => {
  const flat = { ...untouched, kind: 'plain' as const, opacity: 10 };
  expect(asAtNight({ primary: flat, secondary: { ...flat, tint: 'blue' }, controls: untouched })).toEqual({ primary: { ...flat, tint: 'light' }, secondary: { ...flat, tint: 'blue' }, controls: untouched });
});
test('a progressive blur is neither of them', () => {
  const before = drawn('blur');
  theme.primary = theme.secondary = { ...untouched, kind: 'plain' };
  expect(drawn('blur')).toEqual(before);
});
test('words can be read on white through any body from 65% up, and get all of the ink under that', () => {
  const ink: Colour = [0.95, 0.95, 0.97, 1], canvas: Colour = [0, 0, 0, 1], white: Colour = [1, 1, 1, 1];
  for (const opacity of [65, plain.opacity.start, plain.opacity.most]) {
    const share = leastInk(ink, canvas, opacity), ground = over([0, 0, 0, opacity / 100], white);
    expect(share).toBeLessThan(100);
    expect(apart(over([ink[0], ink[1], ink[2], share / 100], ground), ground)).toBeGreaterThanOrEqual(READS);
  }
  expect(leastInk(ink, canvas, plain.opacity.least)).toBe(100);
});

const flat = { ...untouched, kind: 'plain' as const, blur: 10, opacity: 20 };
test('what glass does is on for glass and off for what is plain, until someone says otherwise', () => {
  const all = (on: boolean) => ({ cards: on, bends: on, flows: on, words: on, colours: on });
  expect(doing(untouched, theme)).toEqual(all(true));
  expect(doing(flat, theme)).toEqual(all(false));
  theme.does = { flows: true, cards: false };
  expect(doing(flat, theme)).toEqual({ ...all(false), flows: true });
  expect(doing(untouched, theme)).toEqual({ ...all(true), cards: false });
  expect(asAtNight({ ...theme }).does).toEqual({ flows: true, cards: false });
});
