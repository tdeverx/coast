import { afterEach, expect, test } from 'bun:test';
import { pictures } from './pictures';

let count = 0;
const steps = new Set<() => boolean>();
const screen = () => { for (const step of steps) step(); };
const frames = (step: () => boolean) => { steps.add(step); return () => { steps.delete(step); }; };
afterEach(() => { steps.clear(); });

/** A film that says it is ready before its picture is there, as Safari's does. */
class Film extends EventTarget {
  readyState = 0; seeking = false; paused = false; currentTime = 0; asked = new Map<number, (now: number, about: { mediaTime: number }) => void>();
  requestVideoFrameCallback(call: (now: number, about: { mediaTime: number }) => void) { this.asked.set(++count, call); return count; }
  cancelVideoFrameCallback(id: number) { this.asked.delete(id); }
  says(...events: string[]) { for (const event of events) this.dispatchEvent(new Event(event)); }
  picture(mediaTime = this.currentTime) { const now = [...this.asked.values()]; this.asked.clear(); for (const call of now) call(0, { mediaTime }); }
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

test('one that stands still is drawn at once when its picture is known, and one that is left no more', () => {
  const { film, leave: first } = watch();
  film.readyState = 4; film.currentTime = 60; film.picture(); screen();
  film.paused = true; first();
  const { drawn, leave } = watch(film);
  screen();
  expect(drawn.times).toBe(1);
  film.picture(); leave(); screen();
  expect(drawn.times).toBe(1);
  expect(film.asked.size + steps.size).toBe(0);
});

test('the picture from before a jump is not drawn, and a step back asks for the right one', async () => {
  const { film, drawn, leave } = watch();
  film.readyState = 4; film.paused = true; film.picture(); screen();
  film.currentTime = 900; film.says('seeking', 'seeked');
  film.picture(0); screen();
  expect(drawn.times).toBe(1);
  await Bun.sleep(200);
  expect(film.currentTime).toBeCloseTo(899.9);
  film.says('seeking', 'seeked'); film.picture(899.88); screen();
  expect(drawn.times).toBe(2);
  await Bun.sleep(200);
  expect(film.currentTime).toBeCloseTo(899.9);
  leave();
});

test('a film that tells of the right picture at once stays where it is', async () => {
  const { film, leave } = watch();
  film.readyState = 4; film.paused = true; film.currentTime = 900; film.says('seeking', 'seeked');
  film.picture(); screen(); await Bun.sleep(200);
  expect(film.currentTime).toBe(900);
  leave();
});

test('it steps back three times and then leaves the film alone', async () => {
  const { film, leave } = watch();
  film.readyState = 4; film.paused = true; film.currentTime = 900;
  for (let i = 0; i < 5; i++) { film.says('seeking', 'seeked'); await Bun.sleep(180); }
  expect(film.currentTime).toBeCloseTo(899.7);
  leave();
});

test('the next film in the same element is waited for anew', () => {
  const { film, drawn } = watch();
  film.readyState = 4; film.picture();
  film.asked.clear(); film.says('emptied'); screen();
  expect(drawn.times).toBe(0);
  film.picture(); screen();
  expect(drawn.times).toBe(1);
});

test('a film that runs for a second and tells of nothing is given up on, one that tells is not', () => {
  const said = { silent: 0 }, film = new Film();
  const leave = pictures(film as unknown as HTMLVideoElement, () => {}, frames, () => { said.silent += 1; });
  film.readyState = 4;
  const run = (seconds: number, tells: boolean) => { for (let i = 0; i < seconds * 50; i++) { film.currentTime += 0.02; if (tells) film.picture(); screen(); } };
  run(3, true); run(0.9, false);
  expect(said.silent).toBe(0);
  run(0.2, false);
  expect(said.silent).toBeGreaterThan(0);
  leave();
});
