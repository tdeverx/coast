// When everything in a mix is on, if it plays on from here. Coast waits for whoever watches, so while it is off or on hold all of it moves along with the clock.
import type { Mix } from '#lib/mix/model.js';

export type On = Mix['list'][number];
/** `from` and `to` in milliseconds, as the clock has them. `at`: where they are in the first, in seconds. */
export function timesOf(list: readonly On[], at: number, now: number): { on: On; from: number; to: number }[] {
  let begins = now - at * 1000;
  return list.map((on) => { const from = begins; begins += on.minutes * 60_000; return { on, from, to: begins }; });
}
