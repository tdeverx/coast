import { expect, test } from 'bun:test';
import * as v from 'valibot';
import { describeDevice, digitsSchema, emailSchema, recoverySchema } from '../src/lib/auth/sign-in';
import { codeAt, newSecret, setupAddress, stepAt, stepOf } from '../src/lib/server/auth/totp';
import { sixDigits } from '../src/lib/server/auth/challenges.server';
import { letterParts } from '../src/lib/server/mail/letter';

test('codes from an authenticator app are the ones RFC 6238 lists', () => {
  // The secret of its appendix B, "12345678901234567890", in base 32. The eight digits there end in these six.
  const secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
  for (const [seconds, code] of [[59, '287082'], [1111111109, '081804'], [1111111111, '050471'], [1234567890, '005924'], [2000000000, '279037'], [20000000000, '353130']] as const)
    expect(codeAt(secret, stepAt(seconds * 1000))).toBe(code);
});
test('a code works a little early or late, and never twice', () => {
  const secret = newSecret(), now = 1_800_000_000_000, here = stepAt(now);
  expect(secret).toMatch(/^[A-Z2-7]{32}$/);
  for (const step of [here - 1, here, here + 1]) expect(stepOf(secret, codeAt(secret, step), null, now)).toBe(step);
  for (const step of [here - 2, here + 2]) expect(stepOf(secret, codeAt(secret, step), null, now)).toBeUndefined();
  expect(stepOf(secret, codeAt(secret, here), here, now)).toBeUndefined();
  expect(stepOf(secret, codeAt(secret, here - 1), here, now)).toBeUndefined();
});
test('the address for an authenticator app names the server and the account', () => {
  const address = new URL(setupAddress('ABC', 'ada', 'coast.example'));
  expect([address.protocol, address.host, address.searchParams.get('secret'), address.searchParams.get('issuer')]).toEqual(['otpauth:', 'totp', 'ABC', 'Coast (coast.example)']);
  expect(address.href).not.toContain('+');
});
test('what people type is read as they mean it', () => {
  expect(v.parse(digitsSchema, ' 123 456')).toBe('123456');
  expect(v.parse(recoverySchema, 'abcde-fghjk')).toBe('ABCDEFGHJK');
  expect(v.parse(emailSchema, ' Ada@Example.com ')).toBe('ada@example.com');
  for (const wrong of ['12345', '1234567', '12345a']) expect(v.safeParse(digitsSchema, wrong).success).toBe(false);
  expect(v.safeParse(emailSchema, 'ada@example.com\r\nBcc: x@example.com').success).toBe(false);
  for (let i = 0; i < 200; i++) expect(sixDigits()).toMatch(/^\d{6}$/);
});
test('a browser gets a name people know', () => {
  const names = {
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15': ['Safari on Mac', 'computer'],
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0 Mobile/15E148 Safari/604.1': ['Chrome on iPhone', 'phone'],
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Edg/140.0.0.0': ['Edge on Windows', 'computer'],
    'Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0': ['Firefox on Linux', 'computer'],
    'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36': ['Chrome on Android', 'phone'],
    'curl/8': ['Unknown device', 'unknown'],
  } as const;
  for (const [agent, [name, kind]] of Object.entries(names)) expect(describeDevice(agent)).toEqual({ name, kind });
  expect(describeDevice(null).name).toBe('Unknown device');
});
test('a letter says the same as words and as a page, and what someone typed stays text', () => {
  const { text, html } = letterParts({ subject: 'x', lines: ['<b>Ada</b> & co'], code: '123456', link: { text: 'Open', href: 'https://coast.example/login#link=a"b' }, after: 'Bye' });
  expect(text).toBe('<b>Ada</b> & co\n\n123456\n\nOpen: https://coast.example/login#link=a"b\n\nBye\n');
  expect(html).toContain('&lt;b&gt;Ada&lt;/b&gt; &amp; co');
  expect(html).toContain('href="https://coast.example/login#link=a&quot;b"');
});
