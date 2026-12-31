/** How far Coast's clock was from this one, as one answer told it, and how long that answer took. */
type Reading = { offset: number; trip: number; at: number };
/** A better reading counts for this long. */
const countsMs = 60_000;

/**
 * How far Coast's clock is from this one. An answer can be wrong by half the time it took, because nobody knows on which of
 * the two ways that was. Taking each one as it comes, a single slow answer moved the party's place by a second, and the
 * player ran after it and back again. So the quickest answer of the last minute counts.
 */
export function partyClock() {
  let readings: Reading[] = [];
  return {
    /** An answer came at `at`, asked for at `asked`, that said it was `server` there. All in milliseconds. */
    heard(server: number, asked: number, at: number) {
      if (!Number.isFinite(server)) return;
      const one = { offset: server - (asked + at) / 2, trip: Math.max(0, at - asked), at };
      // Further apart than both could be wrong: a clock was set, or the device slept.
      readings = readings.filter(other => at >= other.at && at - other.at <= countsMs && Math.abs(other.offset - one.offset) <= (other.trip + one.trip) / 2 + 100);
      readings.push(one);
    },
    get known() { return readings.length > 0; },
    get offset() { return readings.length ? readings.reduce((best, one) => (one.trip <= best.trip ? one : best)).offset : 0; },
  };
}
