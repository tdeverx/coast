import { expect, test } from 'bun:test';
import { served, type Does } from '../src/next/search/doors';
import { load } from '../src/routes/(next)/next/backstage/[...path]/+page.server';

test('an address in Backstage waits for whoever came in with a PIN, and is shut to everyone else', async () => {
  const at = async (user: object, path = '') => { try { await load({ locals: { user }, params: { path } } as never); return 'open'; } catch (cause) { return (cause as { location: string }).location; } };
  expect(await at({ role: 'user', adminLocked: true }, 'people/person/one')).toBe('/for-you?backstage=people%2Fperson%2Fone');
  expect(await at({ role: 'user', adminLocked: true })).toBe('/for-you?backstage=');
  expect(await at({ role: 'user' }, 'people')).toBe('/for-you');
  expect(await at({ role: 'admin' }, 'people')).toBe('open');
});
test('the first of what the search has of Backstage is the way in, which is all that is found before that', () => {
  expect(served(new Proxy({} as Does, { get: () => () => {} }))[0]!.id).toBe('backstage');
});
