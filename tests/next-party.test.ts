import { expect, test } from 'bun:test';
import type { PartyMessage } from '../src/lib/playback/synced/model';
import { defaultPartySettings } from '../src/lib/playback/synced/model';
import { aheadSays, aheadShort, apartSays, doingOf, feltBy, lineOf, requeued, unready } from '../src/next/hub/party';

const said = (userId: string | null, body: string, more: Partial<PartyMessage> = {}) => ({ id: `${userId}-${body}`, number: 1, kind: 'reaction', userId, username: userId, body, target: null, ...more }) as PartyMessage;

test('a face in a party wears what that person last reacted with', () => {
  const felt = feltBy([said('june', '😂'), said('sol', '🔥'), said('june', '👏')]);
  expect([...felt]).toEqual([['june', '👏'], ['sol', '🔥']]);
});

test('messages, answers to a message and people who are gone put nothing on a face', () => {
  expect(feltBy([said('june', 'Look at that', { kind: 'message' }), said('june', '😂', { target: 'other' }), said(null, '🔥')]).size).toBe(0);
});

const person = (userId: string, more = {}) => ({ userId, username: userId, avatar: null, joined: true, buffering: false, online: true, ready: true, unavailable: false, ...more });
const room = (more = {}, ...participants: ReturnType<typeof person>[]) => ({ mediaType: 'video' as const, settings: { ...defaultPartySettings, ...more }, participants });

test('only a party that asks shows who is not ready, before who the host is', () => {
  const june = person('june', { ready: false });
  expect(lineOf('june', 'june', room({}, june))).toBe('Host');
  expect(lineOf('june', 'june', room({ readyCheck: true }, june))).toBe('Not ready');
  expect(unready({ ...room({ readyCheck: true }, june), mediaType: 'reading' }, 'june')).toBe(false);
  expect(unready(room({ readyCheck: true }, person('june', { ready: false, joined: false })), 'june')).toBe(false);
});

test('how someone is doing says the worst of it first', () => {
  const says = (more: object, asks = false) => { const one = person('june', more); return doingOf(one, room({ readyCheck: asks }, one)); };
  expect([says({ joined: false, online: false }), says({ online: false, buffering: true }), says({ unavailable: true, buffering: true }), says({ buffering: true }), says({ ready: false }), says({ ready: false }, true)])
    .toEqual(['Invited', 'Connection lost', 'Can’t play this', 'Loading', 'Ready', 'Not ready']);
  expect([apartSays(null), apartSays(0.2), apartSays(1.24)]).toEqual(['Not playing here', 'Together', '1.2 s apart']);
  expect([aheadSays(0), aheadSays(0.5), aheadSays(-1)]).toEqual(['With everyone', '0.5 s ahead', '1.0 s behind']);
  expect([aheadShort(0), aheadShort(0.5), aheadShort(-1)]).toEqual(['0.0 s', '+0.5 s', '−1.0 s']);
});

test('changing the songs of a party never changes which one plays', () => {
  const queue = ['a', 'b', 'a', 'c'], playing = (next?: { queue: string[]; queueIndex: number }) => next && [next.queue.join(''), next.queueIndex];
  expect(playing(requeued(queue, 2, 0, 'out'))).toEqual(['bac', 1]);
  expect(playing(requeued(queue, 2, 3, 'out'))).toEqual(['aba', 2]);
  expect(playing(requeued(queue, 2, 2, 'up'))).toEqual(['aabc', 1]);
  expect(playing(requeued(queue, 2, 3, 'up'))).toEqual(['abca', 3]);
  expect(playing(requeued(queue, 2, 0, 'down'))).toEqual(['baac', 2]);
  expect([requeued(queue, 2, 2, 'out'), requeued(queue, 2, 0, 'up'), requeued(queue, 2, 3, 'down')]).toEqual([undefined, undefined, undefined]);
});
