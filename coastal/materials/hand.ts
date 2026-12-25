/** How long a finger may rest before its speed no longer counts, in ms. */
const RESTS = 80;

/** How fast something goes that a finger holds, per second. Let go, whatever takes over goes on at that speed. */
export function handSpeed() {
  let trail: { to: number; at: number }[] = [];
  const recent = (now: number) => trail.filter(({ at }) => now - at < RESTS);
  return {
    /** It is here now. */
    at(to: number, now = performance.now()) { trail = [...recent(now), { to, at: now }]; },
    speed(now = performance.now()) {
      const [first, ...rest] = recent(now), last = rest.at(-1);
      return first && last && last.at > first.at ? ((last.to - first.to) / (last.at - first.at)) * 1000 : 0;
    },
    /** Let go: gives the speed it had, and forgets it. Nothing if nobody held it. */
    letGo() { const had = trail.length ? this.speed() : undefined; trail = []; return had; },
  };
}
