import { expect, test } from 'bun:test';
import { extras, plain } from '../../coastal/plain';
import { alike, kept, keptIn, longest, presets, read, written } from '../../src/next/settings/themes';

test('every theme comes back from its line as it was', () => {
  for (const one of presets) {
    const back = read(` ${written(one)}\n`)!;
    expect(back.name).toBe(one.name);
    expect(alike(back.theme, one.theme)).toBe(true);
    expect(written(one).length).toBeLessThan(160);
  }
  expect(read(written({ ...presets[0]!, name: 'Été: 50% – 夜' }))!.name).toBe('Été: 50% – 夜');
});

test('a number past its slider ends where that does', () => {
  const { primary, controls } = read('coast-theme:Loud:plain-blue-999-999-999-0-999:glass-dark-0-100-100-100:glass-light-0-100-100-100')!.theme;
  expect(primary).toMatchObject({ opacity: plain.opacity.most, blur: plain.blur.most, border: extras.most, gradient: extras.least });
  expect(controls.tint).toBe('light');
});

test('anything else is refused', () => {
  const good = written(presets.find(({ id }) => id === 'midnight')!);
  for (const bad of ['', 'hello', '{"primary":{}}', `${good}:glass-dark-0-1-1-1`, good.replace('coast-theme', 'theme'), good.replace('glass-dark', 'wood-dark'), good.replace('glass-dark', 'glass-constructor'), good.replace('glass-dark', 'glass-url(x)'), good.replace('-45-', '--45-'), good.replace('-45-', '-4e1-'), good.replace(':Midnight:', '::'), good.replace(':Midnight:', ':%E0%A4%A:'), good.replace(':Midnight:', ':%E2%80%AE%00:'), good + 'x'.repeat(600)]) expect(read(bad)).toBeUndefined();
});

test('a name is cut and has nothing hidden in it', () => {
  const name = (called: string) => read(written({ ...presets[0]!, name: called }))!.name;
  expect(name('a\u202Eb\u0000c')).toBe('abc');
  expect([...name('x'.repeat(99))].length).toBe(longest);
});

test('what a device keeps comes back as it was, and anything else is Coast as it comes', () => {
  const fog = presets.find(({ id }) => id === 'fog')!.theme, mine = { name: 'My Fog', theme: { ...fog, controls: { ...fog.controls, opacity: 40 } } };
  const back = keptIn(kept({ at: 'My Fog', mode: 'light', theme: mine.theme, own: [mine] }));
  expect(back.mode).toBe('light');
  expect(back.at).toBe('My Fog');
  expect(alike(back.theme, mine.theme)).toBe(true);
  expect(back.own.map(({ name }) => name)).toEqual(['My Fog']);
  expect(alike(back.own[0]!.theme, mine.theme)).toBe(true);
  for (const words of [null, '', 'null', '[]', '{"theme":7,"own":"x","mode":"sideways"}', '{"own":["coast-theme:x","nothing",5]}']) {
    const none = keptIn(words);
    expect(alike(none.theme, presets[0]!.theme)).toBe(true);
    expect(none.own).toEqual([]);
    expect(none.mode).toBe('dark');
  }
});
