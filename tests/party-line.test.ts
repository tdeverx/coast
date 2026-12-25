import { afterEach, expect, jest, test } from 'bun:test';
import { openPartyLine, retryDelay } from '../src/lib/playback/synced/line';
import type { PartyMessage, PartyMessages } from '../src/lib/playback/synced/model';

class FakeSource {
  static all: FakeSource[] = [];
  listeners = new Map<string, (event: any) => void>();
  closed = false;
  constructor(readonly url: string) { FakeSource.all.push(this); }
  addEventListener(event: string, listener: any) { this.listeners.set(event, listener); }
  close() { this.closed = true; }
  say(event: string, data: unknown = {}) { this.listeners.get(event)!({ data: JSON.stringify(data) }); }
}
const latest = () => FakeSource.all.at(-1)!;
const message = (number: number | null, body = String(number)) => ({ id: String(number ?? body), number, body }) as PartyMessage;
const page = (numbers: number[], more = false, last = numbers.at(-1) ?? 0): PartyMessages => ({ messages: numbers.map(number => message(number)), last, more });
const flush = async () => { for (let index = 0; index < 20; index++) await Promise.resolve(); };

function start(options: { after?: number; read?: (url: string) => Promise<PartyMessages> } = {}) {
  FakeSource.all = [];
  const heard: string[] = [];
  const line = openPartyLine('room', {
    open: url => new FakeSource(url) as any,
    ontimeline: timeline => heard.push(`timeline ${timeline.revision}${timeline.seek ? ' seek' : ''}`),
    onitem: item => heard.push(`item ${item.item.mediaId}`), onmessage: one => heard.push(`message ${one.body}`),
    onremoved: id => heard.push(`removed ${id}`), onchange: up => heard.push(up ? 'up' : 'down'), onclosed: reason => heard.push(`closed ${reason}`),
    ...options,
  });
  return { line, heard };
}
afterEach(() => { jest.useRealTimers(); });

test('a line reports the item, the timeline and each message once', () => {
  const { line, heard } = start();
  expect(latest().url).toBe('/api/v1/synced/room/events');
  expect(line).toMatchObject({ up: false, last: undefined });
  latest().say('item', { revision: 4, item: { mediaId: 'film' } });
  latest().say('timeline', { revision: 4 });
  latest().say('messages', page([3, 5]));
  latest().say('message', message(5));
  latest().say('message', message(8));
  latest().say('message', message(null, 'not kept'));
  latest().say('timeline', { revision: 3 });
  latest().say('timeline', { revision: 4, seek: true });
  latest().say('removed', { id: '5' });
  expect(heard).toEqual(['item film', 'timeline 4', 'message 3', 'message 5', 'up', 'message 8', 'message not kept', 'timeline 4 seek', 'removed 5']);
  expect(line).toMatchObject({ up: true, last: 8 });
  line.close();
  expect(latest().closed).toBe(true);
});

test('a dropped line comes back with the last number and does not repeat the item', () => {
  jest.useFakeTimers();
  const { line, heard } = start({ after: 2 });
  expect(latest().url).toEndWith('/events?after=2');
  latest().say('item', { revision: 1, item: { mediaId: 'film' } });
  latest().say('messages', page([7]));
  const dropped = latest();
  dropped.say('error');
  expect(dropped.closed).toBe(true);
  expect(line.up).toBe(false);
  // The heartbeat covers the gap; the restored line then has nothing to repeat.
  line.receive(page([9]));
  jest.advanceTimersByTime(1_000);
  expect(FakeSource.all).toHaveLength(2);
  expect(latest().url).toEndWith('/events?after=9');
  dropped.say('message', message(100));
  latest().say('item', { revision: 1, item: { mediaId: 'film' } });
  latest().say('messages', page([], false, 9));
  expect(heard).toEqual(['item film', 'message 7', 'up', 'down', 'message 9', 'up']);
  // A server that says goodbye, or says nothing at all, is asked again.
  latest().say('restart');
  jest.advanceTimersByTime(1_000);
  expect(FakeSource.all).toHaveLength(3);
  latest().say('messages', page([], false, 9));
  jest.advanceTimersByTime(61_000);
  expect(FakeSource.all).toHaveLength(4);
  line.close();
  jest.advanceTimersByTime(120_000);
  expect(FakeSource.all).toHaveLength(4);
});

test('a gap shown by the ping is read page by page, ahead of what arrives meanwhile', async () => {
  const pages = [page([4, 5], true), page([6])], asked: string[] = [];
  let answer!: () => void;
  const { line, heard } = start({ after: 3, read: async url => {
    asked.push(url);
    if (asked.length === 1) await new Promise<void>(resolve => { answer = resolve; });
    return pages.shift()!;
  } });
  latest().say('messages', page([], false, 3));
  latest().say('ping', { number: 3 });
  expect(asked).toHaveLength(0);
  latest().say('ping', { number: 6 });
  latest().say('ping', { number: 6 });
  latest().say('message', message(7));
  answer();
  await flush();
  expect(asked).toEqual(['/api/v1/synced/room/messages?after=3', '/api/v1/synced/room/messages?after=5']);
  expect(heard).toEqual(['up', 'message 4', 'message 5', 'message 6', 'message 7']);
  line.close();
});

test('a failed read leaves the gap for the next ping', async () => {
  let fail = true;
  const { line, heard } = start({ after: 3, read: async () => {
    if (fail) throw new Error('offline');
    return page([4, 5]);
  } });
  latest().say('messages', page([], false, 3));
  latest().say('ping', { number: 4 });
  latest().say('message', message(5));
  await flush();
  expect(line.last).toBe(3);
  fail = false;
  latest().say('ping', { number: 5 });
  await flush();
  expect(heard).toEqual(['up', 'message 4', 'message 5']);
  line.close();
});

test('losing access is final', () => {
  jest.useFakeTimers();
  const { line, heard } = start();
  latest().say('messages', page([]));
  latest().say('closed', { reason: 'kicked' });
  jest.advanceTimersByTime(120_000);
  expect(heard).toEqual(['up', 'down', 'closed kicked']);
  expect(FakeSource.all).toHaveLength(1);
  expect(line.up).toBe(false);
});

test('waiting grows to half a minute and is spread out', () => {
  expect(retryDelay(0, 0)).toBe(500);
  expect(retryDelay(0, 1)).toBe(1_000);
  expect(retryDelay(20, 1)).toBe(30_000);
});
