import { expect, test } from 'bun:test';
import { extras, plain } from '../../coastal/plain';
import { alike, longest, presets, read, written } from './themes';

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
  const good = written(presets[1]!);
  for (const bad of ['', 'hello', '{"primary":{}}', `${good}:glass-dark-0-1-1-1`, good.replace('coast-theme', 'theme'), good.replace('glass-dark', 'wood-dark'), good.replace('glass-dark', 'glass-constructor'), good.replace('glass-dark', 'glass-url(x)'), good.replace('-45-', '--45-'), good.replace('-45-', '-4e1-'), good.replace(':Midnight:', '::'), good.replace(':Midnight:', ':%E0%A4%A:'), good.replace(':Midnight:', ':%E2%80%AE%00:'), good + 'x'.repeat(600)]) expect(read(bad)).toBeUndefined();
});

test('a name is cut and has nothing hidden in it', () => {
  const name = (called: string) => read(written({ ...presets[0]!, name: called }))!.name;
  expect(name('a\u202Eb\u0000c')).toBe('abc');
  expect([...name('x'.repeat(99))].length).toBe(longest);
});
