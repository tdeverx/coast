// A party line is only kept for someone who still reads the room themselves, which is where their right to be in it is checked.
import { afterEach, expect, jest, test } from 'bun:test';
import { openLine, publishRoom, reserveLine, seenPerson, type RoomFacts } from '../src/lib/playback/synced/lines.server';

afterEach(() => { jest.useRealTimers(); });
const facts = (id: string): RoomFacts => ({ id, revision: 1, hostId: 'host', mediaId: 'film', mediaType: 'video', edition: null, durationSeconds: 100, reading: null,
  readingFormat: null, positionSeconds: 0, paused: true, bufferingPaused: false, updatedAt: new Date(0).toISOString(), ended: false }) as unknown as RoomFacts;
async function heard(room: string, during: (person: string) => void) {
  jest.useFakeTimers();
  const line = reserveLine('guest', room);
  publishRoom(facts(room));
  const reader = openLine(line, { messages: [], last: 0, more: false }).body!.getReader(), text = new TextDecoder();
  during('guest');
  let all = '';
  for (;;) {
    const part = await Promise.race([reader.read(), Promise.resolve(null)]);
    if (!part || part.done) break;
    all += text.decode(part.value);
  }
  return all;
}

test('a line whose person no longer reads the room is asked for again', async () => {
  expect(await heard('quiet-room', () => { jest.advanceTimersByTime(130_000); })).toContain('event: restart');
});
test('a line whose person keeps reading the room stays', async () => {
  const all = await heard('read-room', (person) => { for (let at = 0; at < 13; at += 1) { jest.advanceTimersByTime(10_000); seenPerson(person, 'read-room'); } });
  expect(all).toContain('event: ping');
  expect(all).not.toContain('event: restart');
});
