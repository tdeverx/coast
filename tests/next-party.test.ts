import { expect, test } from 'bun:test';
import type { PartyMessage, RoomState } from '../src/lib/playback/synced/model';
import { defaultPartySettings } from '../src/lib/playback/synced/model';
import { aheadSays, aheadShort, apartSays, doingOf, feltBy, lineOf, unready, waitNote } from '../src/next/hub/party';

const said = (userId: string | null, body: string, more: Partial<PartyMessage> = {}) => ({ id: `${userId}-${body}`, number: 1, kind: 'reaction', userId, username: userId, body, target: null, ...more }) as PartyMessage;

test('a face in a party wears what that person last reacted with', () => {
  const felt = feltBy([said('june', '😂'), said('sol', '🔥'), said('june', '👏')]);
  expect([...felt]).toEqual([['june', '👏'], ['sol', '🔥']]);
});

test('messages, answers to a message and people who are gone put nothing on a face', () => {
  expect(feltBy([said('june', 'Look at that', { kind: 'message' }), said('june', '😂', { target: 'other' }), said(null, '🔥')]).size).toBe(0);
});

const person = (userId: string, more: Partial<RoomState['participants'][number]> = {}): RoomState['participants'][number] => ({ userId, username: userId, avatar: null, joined: true, buffering: false, online: true, ready: true, unavailable: false, ...more });
const room = (more = {}, ...participants: ReturnType<typeof person>[]) => ({ mediaType: 'video' as const, paused: false, bufferingPaused: false, settings: { ...defaultPartySettings, ...more }, participants });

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

test('a party that stands still says for whom, and what they are missing', () => {
  const late = (userId: string, more = {}) => person(userId, { awaited: true, ...more });
  const waits = (me: string, more: object, ...people: ReturnType<typeof person>[]) => { const note = waitNote({ ...room(more, ...people), paused: false, bufferingPaused: true }, me); return note && [note.title, note.line]; };
  expect(waits('june', {}, person('june'), late('sol', { buffering: true }))).toEqual(['Waiting for sol', 'Loading']);
  expect(waits('june', {}, person('june'), late('sol'))).toEqual(['Waiting for sol', 'Catching up']);
  expect(waits('june', {}, person('june'), late('sol', { online: false }))).toEqual(['Waiting for sol', 'Connection lost']);
  expect(waits('june', {}, late('june', { buffering: true }), late('sol', { buffering: true }), late('kit'))).toEqual(['Waiting for sol and kit', undefined]);
  expect(waits('june', {}, person('june'), late('sol'), late('kit'), late('ada'))).toEqual(['Waiting for sol and 2 others', 'Catching up']);
  expect(waits('june', {}, late('june', { buffering: true }), person('sol'))).toEqual(['Everyone waits for you', 'Loading']);
  // Your own yes is asked for elsewhere, and theirs is what everyone waits for.
  expect(waits('june', { readyCheck: true }, late('june', { ready: false }), person('sol'))).toBeUndefined();
  expect(waits('june', { readyCheck: true }, person('june'), late('sol', { ready: false }))).toEqual(['Waiting for sol', 'Not ready']);
  // On pause, alone, or with everybody there it says nothing.
  expect(waits('june', {}, late('june', { buffering: true }), person('sol', { joined: false }))).toBeUndefined();
  const still = { ...room({}, person('june'), late('sol')), bufferingPaused: true };
  expect(waitNote({ ...still, paused: true }, 'june')).toBeUndefined();
  expect(waitNote({ ...still, paused: false, bufferingPaused: false }, 'june')).toBeUndefined();
  expect([lineOf('sol', 'sol', { ...still, paused: false }), lineOf('sol', 'sol', { ...still, paused: true })]).toEqual(['Catching up', 'Host']);
});
