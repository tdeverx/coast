import { describe, expect, test } from 'bun:test';
import { targetOf } from '../src/next/card/picks.svelte';
import type { Shown } from '../src/next/titles';

type Given = Pick<Shown, 'id' | 'item' | 'thing'>;
const item = (kind: string) => ({ id: 'm1', kind }) as NonNullable<Shown['item']>;

describe('what of a card can be picked together with others', () => {
  test('a film keeps its watching by itself, a series for all of its parts', () => {
    expect(targetOf({ id: 'm1', item: item('movie') })).toEqual({ id: 'm1', card: 'm1', tracking: 'tracking' });
    expect(targetOf({ id: 'm1', item: item('show') })).toEqual({ id: 'm1', card: 'm1', tracking: 'tracking/bulk' });
  });
  test('a game or music goes by its id in Coast and has no watching to keep', () => {
    const given: Given = { id: 'card', thing: { id: 'card', kind: 'game', name: 'A game', workId: 'w1' } };
    expect(targetOf(given)).toEqual({ id: 'w1', card: 'card' });
  });
  test('what Coast does not know yet, and a volume, cannot be picked', () => {
    expect(targetOf({ id: 'a', thing: { id: 'a', kind: 'album', name: 'An album' } })).toBeUndefined();
    expect(targetOf({ id: 'v', thing: { id: 'v', kind: 'volume', name: 'A volume', workId: 'w2' } })).toBeUndefined();
  });
});
