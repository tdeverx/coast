/** Where one title is in its turn: its picture, then its trailer, its picture once more, and then it is done. */
export type Phase = 'picture' | 'trailer' | 'after' | 'done';
type Clock = { now(): number; set(call: () => void, wait: number): unknown; clear(timer: unknown): void };
const real: Clock = { now: () => performance.now(), set: (call, wait) => setTimeout(call, wait), clear: (timer) => clearTimeout(timer as ReturnType<typeof setTimeout>) };

/** How long a trailer may take to start, in ms. How long it then lasts is up to the trailer. by hand: a slow connection, not a movement */
const START = 30_000;

/** One turn of one title. It stands still until `running(true)`, and goes on from where it was after every pause. */
export function takeTurn({ hold, trailer, phase: hear, next }: {
  /** How long the picture stays, before the trailer and after it, in ms. */
  hold: number;
  /** There is one, or there may still be. Asked when the picture has been there long enough. */
  trailer: () => boolean;
  phase: (phase: Phase) => void;
  next: () => void;
}, clock: Clock = real) {
  let phase: Phase = 'picture', left = hold, since = 0, timer: unknown, runs = false, over = false;
  const stop = () => { if (timer !== undefined) clock.clear(timer); timer = undefined; };
  const wait = () => {
    stop();
    if (!runs || over || !Number.isFinite(left)) return;
    since = clock.now();
    timer = clock.set(() => { timer = undefined; left = 0; pass(); }, left);
  };
  const enter = (to: Phase, long: number) => { phase = to; left = long; hear(to); wait(); };
  function pass() {
    if (over) return;
    if (phase === 'picture' && trailer()) enter('trailer', START);
    else if (phase === 'picture' || phase === 'trailer') enter('after', hold);
    else if (phase === 'after') { enter('done', Infinity); next(); }
  }
  return {
    get phase() { return phase; },
    running(on: boolean) {
      if (over || runs === on) return;
      if (runs && timer !== undefined) left = Math.max(0, left - (clock.now() - since));
      runs = on;
      wait();
    },
    /** From the start, once it is done. */
    again() { if (!over) enter('picture', hold); },
    /** The trailer has started, so from here it takes as long as it takes. */
    playing() { if (phase === 'trailer') { left = Infinity; stop(); } },
    /** The trailer is over, or there will not be one. */
    ended() { if (!over && phase === 'trailer') enter('after', hold); },
    end() { over = true; stop(); },
  };
}
