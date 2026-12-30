import { expect, test } from 'bun:test';
import type { NotificationEntry } from '#lib/notifications/model.js';
import type { FriendEntry } from '#lib/social/model.js';
import { screenOf, something } from '../src/next/notes/pushed';

const entry = (id: string, kind: string, title: string, more: Partial<NotificationEntry> = {}): NotificationEntry => ({
  id, kind, title, body: null, createdAt: '2026-01-02T10:00:00.000Z', readAt: null, locked: false, actor: null, media: null, sourceLabel: null, destination: null, requestState: null, sessionState: null, actions: [], subjectId: null, ...more,
});
const told = (entries: NotificationEntry[], asks: FriendEntry[] = [], runs = false) => screenOf({ entries, asks, runs });
const film = { id: 'w1', title: 'Night Ferry', href: '/media/w1', artwork: null, availability: 'available', stale: false, card: {} as never };
const by = (username: string) => ({ actor: { username, avatar: null, status: 'offline' as const }, media: film, subjectId: 's1', reaction: '❤️' });

test('one is said in the words of its note, and opens what it is about', () => {
  expect(told([entry('a', 'availability', 'Night Ferry was added to your library', { media: film, destination: '/media/w1' })])).toMatchObject({ title: 'Night Ferry is here', open: '/media/w1', tag: 'a', many: 1 });
  expect(told([entry('a', 'administrator', 'Movie night', { body: 'On Friday' })])).toMatchObject({ title: 'Movie night', body: 'On Friday', open: '/for-you?notifications=true' });
  expect(told([entry('a', 'word-reply', 'x', by('wren'))]).open).toBe('/for-you?notifications=true');
});
test('several of one thing are one, and several things are counted', () => {
  expect(told([entry('a', 'reaction', 'Reacted ❤️', by('wren')), entry('b', 'reaction', 'Reacted ❤️', by('theo'))])).toMatchObject({ title: 'wren and theo loved your activity', many: 1 });
  const all = ['a', 'b', 'c', 'd'].map((id) => entry(id, 'administrator', `News ${id}`));
  expect(told(all)).toMatchObject({ title: '4 new in Coast', body: 'News a\nNews b\nNews c\nand 1 more', many: 4 });
});
test('who asks to be friends opens Friends, and nothing left to say is still something', () => {
  expect(told([], [{ id: 'f1', username: 'ines' } as FriendEntry])).toMatchObject({ title: 'ines wants to be friends', open: '/for-you?friends=true' });
  expect(told([])).toEqual(something);
});
