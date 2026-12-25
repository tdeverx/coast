import { createSubscriber } from 'svelte/reactivity';
import { frames } from '../materials/linked.svelte';

/** by hand: a picture that takes longer than this is under thirty a second. */
const SLOW = 34;
/** by hand: how long a stretch is that is judged as one, how much of it may go to slow pictures, and how many such stretches in a row it takes. One hiccup is not a struggle. */
const STRETCH = 2000, MAY = 0.3, RUNS = 3;
/** by hand: longer than this between two pictures and nobody was looking. */
const AWAY = 5000;
/** by hand: what a page does while it loads says nothing. */
const SETTLES = 8000;
/** by hand: after a step it gets this long to show what the step was worth, before it is judged again. */
const RESTS = 20000;
/** by hand: nothing changes under a finger or while the page moves. */
const QUIET = 400;
/** As far down as it goes. */
export const MOST = 2;
const KEY = 'coastal.struggles';

/** Says when a device has been slow for long enough to take one thing away. Given the time each picture started. */
export function struggleMeter() {
  let last: number | undefined, seen = 0, slow = 0, runs = 0;
  return {
    frame(at: number) {
      const took = last === undefined ? 0 : at - last;
      last = at;
      if (!took) return false;
      if (took > AWAY) { seen = slow = 0; return false; }
      seen += took;
      if (took > SLOW) slow += took;
      if (seen < STRETCH) return false;
      runs = slow / seen > MAY ? runs + 1 : 0;
      seen = slow = 0;
      if (runs < RUNS) return false;
      runs = 0;
      return true;
    },
    restart() { last = undefined; seen = slow = 0; },
  };
}

const kept = () => { try { return Math.min(MOST, Math.max(0, Number(localStorage.getItem(KEY)) || 0)); } catch { return 0; } };
let struggles = typeof localStorage === 'undefined' ? 0 : kept(), tell = () => {};
const watched = createSubscriber((update) => { tell = update; return () => { tell = () => {}; }; });

/**
 * How much this device struggles, kept on the device itself. 0 is not at all. Each step up, whatever is left to Coast gives up the costliest thing it still has:
 * at 1 what scrolls away fades, at 2 the weather is half as strong. It never goes back down by itself, and what someone chose stays as they chose it. Set it to 0 to start over.
 */
export const device = {
  get struggles() { watched(); return struggles; },
  set struggles(to: number) {
    const next = Math.min(MOST, Math.max(0, Math.round(to)));
    if (next === struggles) return;
    struggles = next;
    try { localStorage.setItem(KEY, String(next)); } catch { /* A browser that keeps nothing starts over each time. */ }
    tell();
  },
};

/** Watches how the device keeps up, once for an app. A step is taken while nothing moves, so nothing changes under a finger. Gives back how to stop. */
export function watchDevice() {
  const meter = struggleMeter();
  let due = false, moved = -Infinity, at = 0, rests = SETTLES;
  const stop = frames((dt) => {
    at += dt * 1000;
    if (at < rests || struggles >= MOST) return true;
    if (meter.frame(at)) due = true;
    if (due && performance.now() - moved > QUIET) { due = false; device.struggles = struggles + 1; rests = at + RESTS; meter.restart(); }
    return true;
  });
  const moves = () => { moved = performance.now(); };
  const away = () => meter.restart();
  const heard = ['scroll', 'pointerdown', 'pointermove', 'touchmove', 'wheel'];
  for (const name of heard) window.addEventListener(name, moves, { capture: true, passive: true });
  document.addEventListener('visibilitychange', away);
  return () => {
    stop();
    for (const name of heard) window.removeEventListener(name, moves, { capture: true });
    document.removeEventListener('visibilitychange', away);
  };
}
