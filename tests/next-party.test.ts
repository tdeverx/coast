import { expect, test } from 'bun:test';
import type { PartyMessage } from '../src/lib/playback/synced/model';
import { feltBy } from '../src/next/hub/party';

const said = (userId: string | null, body: string, more: Partial<PartyMessage> = {}) => ({ id: `${userId}-${body}`, number: 1, kind: 'reaction', userId, username: userId, body, target: null, ...more }) as PartyMessage;

test('a face in a party wears what that person last reacted with', () => {
  const felt = feltBy([said('june', '😂'), said('sol', '🔥'), said('june', '👏')]);
  expect([...felt]).toEqual([['june', '👏'], ['sol', '🔥']]);
});

test('messages, answers to a message and people who are gone put nothing on a face', () => {
  expect(feltBy([said('june', 'Look at that', { kind: 'message' }), said('june', '😂', { target: 'other' }), said(null, '🔥')]).size).toBe(0);
});
