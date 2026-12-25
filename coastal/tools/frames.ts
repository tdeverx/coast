/** How long a slow frame stays in the count, so one pause is not missed. */
const REMEMBERS = 10_000;

/** Counts frames from the time each one started. */
export function frameCounter() {
  let last: number | undefined;
  let gaps: { at: number; took: number }[] = [];
  return {
    frame(at: number) {
      if (last !== undefined) gaps.push({ at, took: at - last });
      last = at;
      while (gaps.length && gaps[0].at < at - REMEMBERS) gaps.shift();
    },
    /** After a time nobody was looking, which is not a slow frame. */
    restart() { last = undefined; },
    clear() { gaps = []; last = undefined; },
    read() {
      const recent = gaps.filter((gap) => gap.at > (last ?? 0) - 1000), time = recent.reduce((sum, gap) => sum + gap.took, 0);
      return { fps: time ? Math.round((recent.length * 1000) / time) : 0, longest: Math.round(gaps.reduce((most, gap) => Math.max(most, gap.took), 0)) };
    },
  };
}
