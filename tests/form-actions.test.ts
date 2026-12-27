import { expect, test } from 'bun:test';
import { Glob } from 'bun';
import { signInAction } from '../src/lib/auth/sign-in.js';

test('no page has a default action beside named ones, which SvelteKit refuses once it is built', async () => {
  let pages = 0;
  for await (const file of new Glob('src/routes/**/+page.server.ts').scan('.')) {
    const actions = (await Bun.file(file).text()).split(/export const actions\b/)[1];
    if (!actions) continue;
    pages++;
    const names = [...actions.matchAll(/(?:^ {2}|\{ )(\w+): async\b/gm)].map(([, name]) => name!);
    expect({ file, mixed: names.includes('default') && names.length > 1 }).toEqual({ file, mixed: false });
  }
  expect(pages).toBeGreaterThan(3);
});
test('signing in keeps where someone was going', () => {
  expect(signInAction('step', new URL('https://coast.example/login?next=%2Fitem%3Fa%3D1'))).toBe('?/step&next=%2Fitem%3Fa%3D1');
  expect(signInAction('password', new URL('https://coast.example/login'))).toBe('?/password');
});
