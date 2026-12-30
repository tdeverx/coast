import { expect, test } from 'bun:test';
import { arrivalPath, CLAIM_DOOR, hintsArrival, hintsNext, INVITE_DOOR, landing, nextPath } from '../src/lib/interface';
import { featureGranted, featurePreferenceEnabled, hasWithdrawnFeatures, featureValues } from '../src/lib/features';

test('pages keep their address and move under the new shell', () => {
  expect(nextPath('/')).toBe('/next');
  expect(nextPath('/for-you')).toBe('/next/for-you');
  expect(nextPath('/media/tmdb/movie/1')).toBe('/next/media/tmdb/movie/1');
  expect(nextPath('/settings')).toBe('/next/settings');
});

test('signing in, setup, invitations, shared links, the API and the way back stay shared', () => {
  for (const path of ['/api/v1/health', '/login', '/logout', '/register', '/setup', '/invite', '/share/abc', '/home-profiles', '/home-profiles/claim', '/onboarding', '/connections/trakt/callback', '/classic', '/ui-preview/demo', '/offline', '/_app/version.json'])
    expect(nextPath(path)).toBeUndefined();
  // A direct address into the new shell is never mapped a second time.
  expect(nextPath('/next')).toBeUndefined();
  expect(nextPath('/next/for-you')).toBeUndefined();
  // Only whole segments count.
  expect(nextPath('/sharelock')).toBe('/next/sharelock');
  expect(nextPath('/nextdoor')).toBe('/next/nextdoor');
});

test('the ways in have a page in both interfaces, and a cookie of their own', () => {
  for (const path of ['/login', '/register', '/setup', '/invite', '/onboarding', '/home-profiles/claim']) expect(arrivalPath(path)).toBe('/next' + path);
  for (const path of ['/logout', '/home-profiles', '/login/more', '/for-you', '/', INVITE_DOOR, CLAIM_DOOR]) expect(arrivalPath(path)).toBeUndefined();
  expect(hintsArrival('coast_ui=next')).toBe(false);
  expect(hintsArrival('coast_ui=next; coast_door=next')).toBe(true);
  expect(hintsNext('coast_door=next')).toBe(false);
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

test('the way back lands on the page someone came from, and nowhere outside Coast', () => {
  expect(landing('/games/42?tab=history')).toBe('/games/42?tab=history');
  expect(landing('/media/album/7')).toBe('/media/album/7');
  expect(landing(null)).toBe('/');
  expect(landing('')).toBe('/');
  // Another site, however it is written, is never a landing.
  for (const to of ['//elsewhere.example', '/\\elsewhere.example', 'https://elsewhere.example', 'javascript:alert(1)', '/a b', '/a\\b'])
    expect(landing(to)).toBe('/');
  // The way back itself and the pages everyone shares would only turn in a circle.
  expect(landing('/classic')).toBe('/');
  expect(landing('/next/for-you')).toBe('/');
  expect(landing('/api/v1/interface')).toBe('/');
});
