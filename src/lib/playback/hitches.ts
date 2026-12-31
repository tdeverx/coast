/**
 * Notices when a film that should be playing slips, and why. It only looks and says so: it never touches the player, and what is
 * done with an answer is up to whoever asked. In a party Coast writes it down (`playback.hitch`, docs/diagnostic-logging.md).
 */
export const hitchCauses = [
  /** The page stood still: nothing in it could run, so nothing was drawn either. */
  'frozen',
  /** The player ran out of video, or had it and couldn't go on with it yet. */
  'loading',
  /** The tab was in the background or behind another window. */
  'hidden',
  /** The device couldn't draw every picture in time. */
  'dropped',
  /** Its speed had just been changed to stay with the party. */
  'speed',
  /** It was sent to the party's place. */
  'jump',
  /** It was ahead and stood still until the party was there. */
  'hold',
  /** The whole party stood still for someone. */
  'party',
  'unknown',
] as const;
export type HitchCause = (typeof hitchCauses)[number];
/** What Coast itself did to stay together. */
export type Correction = 'speed' | 'jump' | 'hold' | 'party';
export type Hitch = {
  cause: HitchCause;
  /** How much later the film is than if it had gone on. */
  lostMs: number;
  /** The longest the page stood still. */
  frozenMs: number;
  dropped: number; shown: number;
  hidden: boolean;
  loading: boolean;
  /** How long before it the speed was last changed. */
  sinceSpeedMs?: number;
};
/** The player at one moment. `at` in milliseconds, `position` in seconds. */
export type Moment = { at: number; position: number; paused: boolean; seeking: boolean; rate: number; ready: boolean; hidden: boolean; shown: number; dropped: number };

/** How often the player is looked at. */
export const lookEveryMs = 250;
/** Browsers don't say to the millisecond where a film is. Less than this between two looks is that. */
const noiseSeconds = 0.06;
/** What someone can notice. Less isn't told. */
const lostSeconds = 0.25, frozenMs = 400, droppedAtOnce = 5, droppedShare = 0.2;
/** It is over once nothing went wrong for this long, and one that doesn't end is told in pieces. */
const calmMs = 1000, longestMs = 10_000;
/** Small losses this close together are one. */
const togetherMs = 3000;
/** A change of speed this long ago can still be what it was. */
const speedCountsMs = 1500;
/** Further than this between two looks is a jump, not a slip. */
const jumpedSeconds = 0.5;

type Open = { from: number; trouble: number; lost: number; frozen: number; dropped: number; atOnce: number; shown: number; hidden: boolean; loading: boolean; sinceSpeedMs?: number; correction?: Exclude<Correction, 'speed'>; /** The first part of it is told already. */ told?: true };

export function hitchWatch() {
  let last: Moment | undefined, open: Open | undefined, starting = true, waited = false, spedAt = -Infinity;
  /** Lost so far without it being enough to say so. A film that is a little too slow all the time is only found by adding it up. */
  let owed = 0;
  /** What the last one lost that was too little to tell, and when it ended. */
  let small = 0, smallAt = -Infinity;
  const begin = (at: number, correction?: Open['correction']): Open => ({ from: at, trouble: at, lost: 0, frozen: 0, dropped: 0, atOnce: 0, shown: 0, hidden: false, loading: false, correction, ...(at - spedAt <= speedCountsMs ? { sinceSpeedMs: Math.round(at - spedAt) } : {}) });
  function finish(at: number): Hitch | undefined {
    const one = open;
    open = undefined;
    if (!one) return;
    const lost = one.correction ? (at - one.from) / 1000 : one.lost, much = one.atOnce >= droppedAtOnce || one.dropped >= droppedAtOnce && one.dropped >= one.shown * droppedShare;
    if (!one.correction && lost < lostSeconds && one.frozen < frozenMs && !much) { small = Math.max(0, lost); smallAt = at; owed = 0; return; }
    small = owed = 0;
    const cause = one.correction ?? (one.frozen >= frozenMs ? 'frozen' : one.loading ? 'loading' : one.hidden ? 'hidden' : much ? 'dropped' : one.sinceSpeedMs !== undefined ? 'speed' : 'unknown');
    return { cause, lostMs: Math.max(0, Math.round(lost * 1000)), frozenMs: Math.round(one.frozen), dropped: one.dropped, shown: one.shown, hidden: one.hidden, loading: one.loading, ...(one.sinceSpeedMs === undefined ? {} : { sinceSpeedMs: one.sinceSpeedMs }) };
  }
  return {
    /** Coast changes something to stay with the party. Returns a slip that ends with it. */
    correct(what: Correction, at: number): Hitch | undefined {
      if (what === 'speed') { spedAt = at; return; }
      // Asked for again and again until it is there, which is still the same one.
      if (open?.correction === what) return;
      const before = finish(at);
      open = begin(at, what);
      starting = true;
      return before;
    },
    /** It has to load, which can be over before the next look. */
    waits() { waited = true; },
    /** Someone paused, or chose another place: what comes now isn't a slip. Returns one that was under way. */
    settle(at: number): Hitch | undefined {
      const before = open?.correction ? undefined : finish(at);
      open = undefined; starting = true; waited = false; small = 0;
      return before;
    },
    /** Look at the player. Returns a slip once it is over. */
    look(now: Moment): Hitch | undefined {
      const before = last, loading = waited || !now.ready;
      last = now; waited = false;
      if (!before) return;
      const plays = !before.paused && !now.paused && !before.seeking && !now.seeking;
      const took = now.at - before.at, moved = now.position - before.position;
      const late = now.hidden || before.hidden ? 0 : Math.max(0, took - lookEveryMs);
      const dropped = Math.max(0, now.dropped - before.dropped), shown = Math.max(0, now.shown - before.shown);
      const add = (one: Open) => {
        one.frozen = Math.max(one.frozen, late); one.dropped += dropped; one.atOnce = Math.max(one.atOnce, dropped); one.shown += shown;
        one.hidden ||= now.hidden; one.loading ||= loading;
      };
      if (starting || !plays) {
        owed = small = 0;
        // It counts from the moment the picture moves. Until then it stands still because it was told to.
        starting = !(plays && moved > 0 && moved < took / 1000 * now.rate + jumpedSeconds);
        if (!open) return;
        if (open.correction) {
          add(open);
          if (!starting) return finish(now.at);
          if (open.told || now.at - open.from < longestMs) return;
          // It may never end, so it is told by now. The rest follows once it does, and not every few seconds, because a party can stand still for hours.
          const rest: Open = { ...begin(now.at, open.correction), told: true }, first = finish(now.at);
          open = rest;
          return first;
        }
        return finish(before.at);
      }
      const lost = took / 1000 * Math.min(before.rate, now.rate) - moved;
      if (moved < -0.1 || lost < -jumpedSeconds) { starting = true; return finish(before.at); }
      const early = owed;
      owed = Math.max(0, owed + lost);
      // One picture lost now and then is usual, and would keep a slip that is over from ending.
      const wrong = owed > noiseSeconds || late >= frozenMs || dropped > 1;
      if (!open && wrong) { open = begin(before.at); open.lost = early + (now.at - smallAt <= togetherMs ? small : 0); small = 0; }
      // What was caught up again isn't lost.
      if (!open) { small = Math.max(0, small + Math.min(0, lost)); return; }
      add(open); open.lost += lost;
      if (wrong) { open.trouble = now.at; owed = 0; }
      if (now.at - open.trouble >= calmMs || now.at - open.from >= longestMs) return finish(now.at);
    },
  };
}

/** So that a device that slips all the time doesn't fill the log: a few a minute, and the next one says how many were left out. */
export function hitchLimit(most = 6, everyMs = 60_000) {
  let told: number[] = [], left = 0;
  return (at: number): { count: number } | undefined => {
    told = told.filter(one => at - one < everyMs);
    if (told.length >= most) { left += 1; return; }
    told.push(at);
    const count = left;
    left = 0;
    return { count };
  };
}
