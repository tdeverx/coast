import { PAUSE } from './severity';

/** How long a slow frame stays in the count, so one pause is not missed. */
const REMEMBERS = 10_000;

/**
 * What one picture of this screen takes, from the frames of the last second. The quicker quarter of them says it, once half of all are about
 * as quick. A page that is slow for a while is not a slower screen, so it goes up only when no frame at all was as quick as before.
 */
export function periodOf(before: number, took: number[]) {
  if (took.length <= 20) return before;
  const sorted = took.toSorted((a, b) => a - b), quick = sorted[sorted.length >> 2]!;
  if (sorted[sorted.length >> 1]! >= quick * 1.1) return before;
  // A screen's rate is a round number, and never less than 30.
  return quick < before * 0.9 || (quick > before * 1.6 && sorted[0]! > before * 1.4) ? 1000 / Math.max(30, Math.round(100 / quick) * 10) : before;
}

/** Counts frames from the time each one started. */
export function frameCounter() {
  let last: number | undefined, period = 1000 / 60;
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
    /** The same against what this screen can show, for numbers with a colour. */
    screen() {
      const since = (ms: number) => gaps.filter((gap) => gap.at > (last ?? 0) - ms).map(({ took }) => took);
      period = periodOf(period, since(1000));
      return { fps: this.read().fps, period, worst: Math.max(0, ...since(5000)), pauses: since(REMEMBERS).filter((took) => took > PAUSE) };
    },
  };
}

export type Pause = { at: number; took: number; script: number; by: string; saw: string[] };
/** A pause this long is written down. */
const WRITTEN = 250;

/**
 * The worst pauses and what ran in them, for a freeze nobody can catch with tools: a phone in the hand. `ran` is told what each frame's own
 * script took; `saw` what happened on the page since the frame before. A long pause with little script in it is the browser's, not ours.
 */
export function pauseRecord(keeps = 4) {
  const spent = new Map<number, { all: number; most: number; by: string }>();
  let last: number | undefined, seen: string[] = [], worst: Pause[] = [];
  return {
    ran(frame: number, took: number, by: string) {
      const so = spent.get(frame) ?? { all: 0, most: 0, by: '' };
      so.all += took;
      if (took > so.most) { so.most = took; so.by = by; }
      spent.set(frame, so);
    },
    saw(what: string) { if (!seen.includes(what)) seen.push(what); },
    frame(at: number) {
      const took = last === undefined ? 0 : at - last, so = last === undefined ? undefined : spent.get(last);
      if (took >= WRITTEN) worst = [...worst, { at: last!, took: Math.round(took), script: Math.round(so?.all ?? 0), by: so?.by ?? '', saw: seen }].sort((a, b) => b.took - a.took).slice(0, keeps);
      for (const frame of spent.keys()) if (frame < at) spent.delete(frame);
      last = at;
      seen = [];
    },
    restart() { last = undefined; seen = []; },
    read: () => worst,
  };
}

/** A pause in a few words someone can read out. */
export const told = ({ at, took, script, by, saw }: Pause) =>
  [`${(took / 1000).toFixed(1)} s at ${Math.floor(at / 60000)}:${String(Math.floor(at / 1000) % 60).padStart(2, '0')}`, `script ${script} ms${by.length > 2 && script >= 50 ? ` in ${by}` : ''}`, ...saw].join(', ');
