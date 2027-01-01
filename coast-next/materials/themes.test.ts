import { expect, test } from 'bun:test';
import { doing } from 'coastal';
import { blurring, keptIn, presets } from '../../src/next/settings/themes';

test('there are two themes, and plain is the one Coast comes with', () => {
  expect(presets.map(({ id }) => id)).toEqual(['plain', 'glass']);
  for (const { id, dark, light } of presets) for (const theme of [dark, light]) for (const slot of ['primary', 'secondary'] as const) expect(theme[slot].kind).toBe(id);
  // What comes up under a finger is glass in both.
  for (const { dark, light } of presets) expect([dark.controls.kind, light.controls.kind]).toEqual(['glass', 'glass']);
  expect(keptIn(null)).toEqual({ id: 'plain', mode: 'dark' });
});

test('plain comes with cards that bend, and glass with all of it', () => {
  const [plain, glass] = presets;
  for (const theme of [plain.dark, plain.light]) expect(doing(theme.primary, theme)).toEqual({ cards: true, bends: false, flows: false, words: false, colours: false });
  for (const theme of [glass.dark, glass.light]) expect(Object.values(doing(theme.primary, theme))).toEqual([true, true, true, true, true]);
});

test('what a device keeps comes back as it was, and anything else is Coast as it comes', () => {
  expect(keptIn('{"id":"glass","mode":"light"}')).toEqual({ id: 'glass', mode: 'light' });
  for (const words of ['', 'null', '[]', '{"id":"wood","mode":"sideways"}', '{"id":7}']) expect(keptIn(words)).toEqual({ id: 'plain', mode: 'dark' });
});

test('what someone turned on or off in a theme comes back, for that theme alone', () => {
  const does = { plain: { cards: false, bends: true }, glass: { words: false, flows: false } };
  expect(keptIn(JSON.stringify({ id: 'plain', mode: 'dark', does }))).toEqual({ id: 'plain', mode: 'dark', does });
  expect(keptIn('{"id":"glass","mode":"dark","does":{"plain":{"cards":"yes","wood":true},"stone":{"cards":true},"glass":7}}')).toEqual({ id: 'glass', mode: 'dark' });
});

test('a progressive blur is kept for the theme it was picked in, and neither comes with one', () => {
  for (const { value } of blurring) expect(keptIn(JSON.stringify({ id: 'glass', mode: 'dark', blur: { glass: value } })).blur).toEqual(value === 'none' ? undefined : { glass: value });
  expect(keptIn('{"id":"plain","mode":"dark","blur":{"plain":"lots","stone":"on"}}')).toEqual({ id: 'plain', mode: 'dark' });
  expect(keptIn('{"id":"plain","mode":"dark","blur":"on"}').blur).toBeUndefined();
});

test('whoever had one of the earlier themes goes on with the closest of the two', () => {
  const had = (line: unknown) => keptIn(null, JSON.stringify({ at: 'x', theme: line, own: [] })).id;
  expect(had('coast-theme:Coast:glass-dark-0-100-100-100:glass-dark-0-100-100-100:glass-light-0-100-100-100')).toBe('glass');
  expect(had('coast-theme:My%20Lagoon:glass-teal-30-100-100-100:plain-blue-45-8-100-150-100:glass-teal-35-100-100-100')).toBe('glass');
  expect(had('coast-theme:Fog:plain-dark-35-16-100-100-100:plain-dark-50-32-100-100-100:plain-light-15-8-100-100-100')).toBe('plain');
  expect(had(7)).toBe('plain');
  // What someone chose since then counts, whatever was there before.
  expect(keptIn('{"id":"plain","mode":"dark"}', '{"theme":"coast-theme:Coast:glass-dark-0-1-1-1"}').id).toBe('plain');
});
