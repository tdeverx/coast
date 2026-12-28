import { expect, test } from 'bun:test';
import { JellyfinAdapter } from '../src/lib/providers/jellyfin/adapter.server';
import { ProviderHttpError } from '../src/lib/server/security/provider-fetch';

const song = 'c'.repeat(32), server = (answer: () => unknown, seen: string[] = []) => new JellyfinAdapter(async (path) => { seen.push(path); return answer(); }, 'device');

test('the words of a song come in seconds and in order, without lines nobody can place', async () => {
  const seen: string[] = [];
  const lines = await server(() => ({ Metadata: {}, Lyrics: [{ Text: ' Second ', Start: 125_000_000 }, { Text: 'First', Start: 0 }, { Text: '', Start: 60_000_000 }, { Text: 'No time' }, { Text: 'None', Start: null }] }), seen).musicLyrics(song);
  expect(seen).toEqual([`/Audio/${song}/Lyrics`]);
  expect(lines).toEqual([{ at: 0, text: 'First' }, { at: 12.5, text: 'Second' }]);
});
test('a song without words has none, and anything else that goes wrong is said', async () => {
  const fails = (status: number) => server(() => { throw new ProviderHttpError(status, 'Jellyfin'); });
  expect(await fails(404).musicLyrics(song)).toEqual([]);
  await expect(fails(500).musicLyrics(song)).rejects.toThrow();
  await expect(server(() => ({})).musicLyrics('../Users')).rejects.toThrow();
});
