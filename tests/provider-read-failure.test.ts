import { expect, test } from 'bun:test';
import { error } from '@sveltejs/kit';
import { providerReadFailure } from '../src/lib/server/api/provider-read.server';
import { AppError } from '../src/lib/server/security/errors';
import { ProviderHttpError } from '../src/lib/server/security/provider-fetch';

const open = new AbortController().signal, secret = 'private upstream detail';
test('people that TMDB can’t tell about right now are unavailable, not a server error', async () => {
  for (const cause of [new TypeError(secret), new DOMException(secret, 'TimeoutError'), new ProviderHttpError(500, null, { error: secret }), new ProviderHttpError(401, null, { error: secret })]) {
    const answer = providerReadFailure(cause, open);
    expect(answer.status).toBe(503);
    expect(await answer.text()).not.toContain(secret);
  }
  const limited = providerReadFailure(new ProviderHttpError(429, 60, {}), open);
  expect([limited.status, limited.headers.get('retry-after')]).toEqual([429, '60']);
});
test('what Coast says itself stays, a cancelled read ends quietly, and a mistake of its own keeps its words inside', async () => {
  expect(providerReadFailure(new AppError(404, 'Nobody by that number.'), open).status).toBe(404);
  try { error(400, 'Invalid.'); } catch (cause) { expect(providerReadFailure(cause, open).status).toBe(400); }
  const abort = new DOMException('Gone', 'AbortError');
  expect(providerReadFailure(abort, AbortSignal.abort()).status).toBe(499);
  const own = providerReadFailure(new RangeError(secret), open);
  expect(own.status).toBe(503);
  expect(await own.json()).toEqual({ error: 'This action could not be completed. Please try again.', code: 'service_unavailable' });
});
