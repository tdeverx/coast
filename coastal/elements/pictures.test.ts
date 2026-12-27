import { afterEach, expect, test } from 'bun:test';
import { pictures } from './pictures';

let count = 0;
const steps = new Set<() => boolean>();
const screen = () => { for (const step of steps) step(); };
const frames = (step: () => boolean) => { steps.add(step); return () => { steps.delete(step); }; };
afterEach(() => { steps.clear(); });

/** A film that says it is ready before its picture is there, as Safari's does. */
class Film extends EventTarget {
  readyState = 0; seeking = false; asked = new Map<number, () => void>();
  requestVideoFrameCallback(call: () => void) { this.asked.set(++count, call); return count; }
  cancelVideoFrameCallback(id: number) { this.asked.delete(id); }
  says(...events: string[]) { for (const event of events) this.dispatchEvent(new Event(event)); }
  picture() { const now = [...this.asked.values()]; this.asked.clear(); for (const call of now) call(); }
}
function watch(film = new Film()) {
  const drawn = { times: 0 };
  return { film, drawn, leave: pictures(film as unknown as HTMLVideoElement, () => { drawn.times += 1; }, frames) };
}

test('a film that is ready but has no picture yet is not drawn', () => {
  const { film, drawn } = watch();
  film.readyState = 4;
  film.says('loadeddata', 'seeked', 'pause', 'playing'); screen(); screen();
  expect(drawn.times).toBe(0);
  film.picture();
  expect(drawn.times).toBe(0);
  screen(); screen();
  expect(drawn.times).toBe(1);
});

test('nothing is drawn while it jumps, and the picture it lands on is', () => {
  const { film, drawn } = watch();
  film.readyState = 4; film.picture(); film.seeking = true;
  screen();
  expect(drawn.times).toBe(0);
  film.seeking = false; film.picture(); screen();
  expect(drawn.times).toBe(1);
});

test('one that stands still is drawn at once, and one that is left no more', () => {
  const film = new Film();
  film.readyState = 4;
  const { drawn, leave } = watch(film);
  screen();
  expect(drawn.times).toBe(1);
  film.picture(); leave(); screen();
  expect(drawn.times).toBe(1);
  expect(film.asked.size + steps.size).toBe(0);
});

test('the next film in the same element is waited for anew', () => {
  const { film, drawn } = watch();
  film.readyState = 4; film.picture();
  film.asked.clear(); film.says('emptied'); screen();
  expect(drawn.times).toBe(0);
  film.picture(); screen();
  expect(drawn.times).toBe(1);
});
