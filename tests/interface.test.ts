import { expect, test } from 'bun:test';
import { hintsNext, nextPath } from '../src/lib/interface';
import { featureGranted, featurePreferenceEnabled, hasWithdrawnFeatures, featureValues } from '../src/lib/features';

test('pages keep their address and move under the new shell', () => {
  expect(nextPath('/')).toBe('/next');
  expect(nextPath('/for-you')).toBe('/next/for-you');
  expect(nextPath('/media/tmdb/movie/1')).toBe('/next/media/tmdb/movie/1');
  expect(nextPath('/settings')).toBe('/next/settings');
});

test('signing in, setup, invitations, shared links, the API and the way back stay shared', () => {
  for (const path of ['/api/v1/health', '/login', '/logout', '/register', '/setup', '/invite', '/share/abc', '/home-profiles', '/home-profiles/claim', '/onboarding', '/connections/trakt/callback', '/classic', '/ui-preview/demo', '/_app/version.json'])
    expect(nextPath(path)).toBeUndefined();
  // A direct address into the new shell is never mapped a second time.
  expect(nextPath('/next')).toBeUndefined();
  expect(nextPath('/next/for-you')).toBeUndefined();
  // Only whole segments count.
  expect(nextPath('/sharelock')).toBe('/next/sharelock');
  expect(nextPath('/nextdoor')).toBe('/next/nextdoor');
});

test('only the exact cookie value is a hint', () => {
  expect(hintsNext('coast_session=a; coast_ui=next')).toBe(true);
  expect(hintsNext('coast_ui=next')).toBe(true);
  expect(hintsNext('coast_ui=nextish; other=coast_ui=next2')).toBe(false);
  expect(hintsNext('xcoast_ui=next')).toBe(false);
  expect(hintsNext('')).toBe(false);
  expect(hintsNext(null)).toBe(false);
});

test('the new interface is off until it is granted and then chosen', () => {
  const config = { experimentalMusic: true, experimentalGaming: true, experimentalBooks: true, experimentalComics: true, experimentalParties: true, experimentalPlanning: true, allowPlaybackSharing: true, enableRequests: true };
  expect(featureGranted(config, 'newInterface', {})).toBe(false);
  expect(featureGranted(config, 'newInterface', { newInterface: true })).toBe(true);
  expect(featurePreferenceEnabled('newInterface', {})).toBe(false);
  expect(featureValues(config, {}, { newInterface: true }).newInterface).toBe(false);
  expect(featureValues(config, { newInterface: true }, { newInterface: true }).newInterface).toBe(true);
  expect(featureValues(config, { newInterface: true }, {}).newInterface).toBe(false);
  // Switching back stops nothing that is running on the server.
  const on = featureValues(config, { newInterface: true }, { newInterface: true });
  expect(hasWithdrawnFeatures(on, { ...on, newInterface: false })).toBe(false);
});
