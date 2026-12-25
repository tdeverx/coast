import { expect, test } from 'bun:test';
import { answer, mayChange, mayMakeAdmin, mayChangeGroup, newAdmin, rightOf, rights, says } from './access';

const bitrate = rightOf('bitrate'), group = { bitrate: '20 Mbps', libraries: ['Films', 'Series'], music: 'on' };

test('an exception replaces the group, and an automation the exception', () => {
  expect(answer(bitrate, { group })).toEqual({ value: '20 Mbps', why: 'group' });
  expect(answer(bitrate, { group, exception: { value: '40 Mbps', until: 'Sunday' } })).toEqual({ value: '40 Mbps', until: 'Sunday', why: 'exception' });
  expect(answer(bitrate, { group, exception: { value: '8 Mbps' }, automation: { value: '80 Mbps', by: 'Quiet hours' } })).toMatchObject({ value: '80 Mbps', why: 'automation' });
});
test('standing, the home and the server only ever take away', () => {
  expect(answer(bitrate, { group, home: { bitrate: '80 Mbps' }, server: { bitrate: '40 Mbps' } }).why).toBe('group');
  expect(answer(bitrate, { group, exception: { value: '80 Mbps' }, server: { bitrate: '40 Mbps' } })).toEqual({ value: '40 Mbps', why: 'server' });
  expect(answer(bitrate, { group, standing: { bitrate: '8 Mbps' }, home: { bitrate: '20 Mbps' } })).toEqual({ value: '8 Mbps', why: 'standing' });
  expect(answer(rightOf('libraries'), { group, home: { libraries: ['Films', 'Kids'] } })).toEqual({ value: ['Films'], why: 'home' });
  expect(answer(rightOf('music'), { group, home: { music: 'off' } })).toEqual({ value: 'off', why: 'home' });
});
test('several are named, all of them in one word', () => {
  const libraries = rightOf('libraries');
  expect([says(libraries, []), says(libraries, ['Films', 'Kids']), says(libraries, libraries.options.map(({ value }) => value))]).toEqual(['None', 'Films, Kids', 'All']);
  expect(new Set(rights.map(({ id }) => id)).size).toBe(rights.length);
});
test('only the owner changes an admin, and nobody but the owner themselves', () => {
  const one = (id: string, role: 'owner' | 'admin' | 'member', people: 'view' | 'change' = 'change') => ({ id, role, areas: { ...newAdmin(), people } });
  const owner = one('a', 'owner'), admin = one('b', 'admin'), looks = one('c', 'admin', 'view'), member = one('d', 'member');
  expect([mayChange(owner, admin), mayChange(owner, member), mayChange(admin, member)]).toEqual([true, true, true]);
  expect([mayChange(admin, admin), mayChange(admin, owner), mayChange(admin, looks), mayChange(looks, member), mayChange(member, member)]).toEqual([false, false, false, false, false]);
  // An admin can't give themselves more by way of their own group.
  expect([mayMakeAdmin(owner, false), mayMakeAdmin(admin, false), mayMakeAdmin(admin, true), mayMakeAdmin(looks, true), mayMakeAdmin(member, true)]).toEqual([true, false, true, false, false]);
  expect([mayChangeGroup(owner, [owner, admin]), mayChangeGroup(admin, [member]), mayChangeGroup(admin, [member, admin]), mayChangeGroup(looks, [member])]).toEqual([true, true, false, false]);
});
