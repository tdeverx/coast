import { expect, test } from 'bun:test';

const { byHand, isApple } = await import('../src/next/install.ts');
const device = (agent: string, more = {}) => ({ agent, fingers: 0, standalone: false, ...more });
const iPhone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1';
const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15';

test('an iPhone and an iPad go by the Home Screen, Safari on a Mac by the Dock', () => {
  expect(byHand(device(iPhone, { fingers: 5 }))).toBe('home');
  expect(byHand(device(mac, { fingers: 5 }))).toBe('home');
  expect(byHand(device(mac))).toBe('dock');
  expect(isApple(device(mac))).toBe(false);
});
test('what is an app already, and what can ask by itself, gets no steps', () => {
  expect(byHand(device(iPhone, { standalone: true }))).toBeUndefined();
  expect(byHand(device('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36'))).toBeUndefined();
  expect(byHand(device('Mozilla/5.0 (X11; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0'))).toBeUndefined();
});
