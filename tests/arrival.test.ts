import { expect, test } from 'bun:test';
import { inviteCode, invitePath } from '../src/lib/auth/invites';
import { passwordRules } from '../src/lib/auth/passwords';
import { registrationSchema } from '../src/lib/auth/registration';
import { ownPath } from '../src/lib/server/auth/sign-in.server';
import { atHome, inviteOf, mailServer } from '../src/next/arrival/entries';
import * as v from 'valibot';

const code = 'a'.repeat(42) + '_', here = new URL('https://coast.example/login');

test('an invite is read out of its link, or as the code alone', () => {
  for (const typed of [code, ` ${code} `, 'https://coast.example' + invitePath(code), 'https://coast.example' + invitePath(code, true), `https://coast.example/register?code=${code}`]) expect(inviteOf(typed)).toBe(code);
  for (const typed of ['', 'hello', code.slice(1), code + 'x', `https://coast.example/invite#other=${code}`]) expect(inviteOf(typed)).toBeUndefined();
});

test('the short code of a ticket is read however someone types it', () => {
  for (const typed of ['K7QP M3XD', 'k7qp-m3xd', ' K7QPM3XD ']) { expect(inviteOf(typed)).toBe('K7QPM3XD'); expect(v.parse(inviteCode, typed)).toBe('K7QPM3XD'); }
  for (const typed of ['K7QP M3X', 'K7QP M3XO', 'K7QP M3XD Z']) { expect(inviteOf(typed)).toBeUndefined(); expect(v.safeParse(inviteCode, typed).success).toBe(false); }
  expect(v.parse(inviteCode, code)).toBe(code);
});

test('a mail server is read with or without a port', () => {
  expect(mailServer(' smtp.example.com ')).toEqual({ host: 'smtp.example.com', port: 465, security: 'tls' });
  expect(mailServer('smtp.example.com:587')).toEqual({ host: 'smtp.example.com', port: 587, security: 'starttls' });
  expect(mailServer('mail:25')).toEqual({ host: 'mail', port: 25, security: 'none' });
});

test('only an address inside the house counts as one', () => {
  for (const at of ['http://jellyfin:8096', 'http://192.168.1.10:8096', 'http://10.0.0.2', 'http://172.20.0.3', 'http://100.100.1.1', 'http://nas.local']) expect(atHome(at)).toBe(true);
  for (const at of ['https://jellyfin.example.com', 'http://8.8.8.8', 'http://172.32.0.1', 'http://100.128.0.1', 'http://10.example.com.evil.example', 'nothing']) expect(atHome(at)).toBe(false);
});

test('nobody is sent out of Coast, or back to the way in', () => {
  expect(ownPath('/media/tmdb/movie/1?tab=cast', here)).toBe('/media/tmdb/movie/1?tab=cast');
  for (const next of [null, '', 'https://elsewhere.example/x', '//elsewhere.example', '/.//elsewhere.example', '/\\elsewhere.example', 'javascript:alert(1)', '/login', '/setup', '/onboarding', '/invite']) expect(ownPath(next, here)).toBe('/for-you');
});

test('the rules someone sees are the ones the server keeps', () => {
  for (const password of ['short', 'alllowercase!', 'NoSpecialSign', 'Lighthouse!', 'Aa!aaaaa', '']) {
    const seen = passwordRules(password).every(({ met }) => met);
    expect(v.safeParse(registrationSchema, { username: 'morgan', displayName: 'Morgan', password, passwordConfirmation: password }).success).toBe(seen);
  }
});
