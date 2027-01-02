import { expect, test } from 'bun:test';
import { arrivalPath, CLAIM_DOOR, CLASSIC_MARK, classicCookie, inClassic, INTERFACE_COOKIE, landing, nextPath } from '../src/lib/interface';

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

test('the ways in have a page in both interfaces', () => {
  for (const path of ['/login', '/register', '/setup', '/invite', '/onboarding', '/home-profiles/claim']) expect(arrivalPath(path)).toBe('/next' + path);
  for (const path of ['/logout', '/home-profiles', '/login/more', '/for-you', '/', '/next/invite', CLAIM_DOOR]) expect(arrivalPath(path)).toBeUndefined();
});

test('everyone gets the new interface, unless the cookie names the classic one', () => {
  const at = (cookies: string | null, door = false) => inClassic(classicCookie(cookies), door);
  for (const cookies of [null, '', 'coast_ui=next', 'coast_ui=', 'xcoast_ui=once', 'coast_ui=onceish; other=coast_ui=once', 'coast_door=next'])
    expect([at(cookies), at(cookies, true)]).toEqual([false, false]);
  // The page /classic led to is classic whatever it is, also a way in.
  expect([at('coast_session=a; coast_ui=once'), at('coast_ui=once', true)]).toEqual([true, true]);
  // Whoever the new interface has nothing for yet still signs in through the new way in.
  expect([at('coast_ui=classic'), at('coast_ui=classic', true)]).toEqual([true, false]);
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

test('the one classic page carries its cookie while it asks about a page, and only then', async () => {
  const shell = await Bun.file(new URL('../src/app.html', import.meta.url)).text();
  const script = shell.match(/<script>\s*\/\/ The one page \/classic led to[\s\S]*?<\/script>/)![0].replace(/<\/?script>/g, '');
  const run = async (mark: string | null) => {
    const sent: string[] = [], jar = { now: '' };
    const document = { documentElement: { getAttribute: (name: string) => name === CLASSIC_MARK ? mark : null }, set cookie(said: string) { jar.now = /Max-Age=0/.test(said) ? '' : said.split(';')[0]; } };
    const window = { fetch: async (input: string | URL | Request) => { sent.push(`${input instanceof Request ? input.url : input} ${jar.now}`); return new Response(''); } };
    new Function('document', 'window', 'location', script)(document, window, { href: 'http://coast.test/for-you', origin: 'http://coast.test' });
    await Promise.all([window.fetch('/search/__data.json?view=watch'), window.fetch(new URL('http://coast.test/library/__data.json'))]);
    await window.fetch('/api/v1/library/shelf');
    await window.fetch('/_app/version.json');
    await window.fetch('https://elsewhere.test/search');
    return { sent, left: jar.now };
  };
  const said = `${INTERFACE_COOKIE}=once`;
  expect(await run('once')).toEqual({ sent: [`/search/__data.json?view=watch ${said}`, `http://coast.test/library/__data.json ${said}`, '/api/v1/library/shelf ', '/_app/version.json ', 'https://elsewhere.test/search '], left: '' });
  // Whoever stays classic keeps their own cookie, and a new page has none to carry.
  for (const mark of ['classic', null]) expect((await run(mark)).sent.every(line => line.endsWith(' '))).toBe(true);
});
