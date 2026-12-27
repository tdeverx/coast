// How large subtitles are and how much earlier or later they come. The size is kept on the device, as what reads well on a phone is
// not what reads well across a room. The timing belongs to one file of subtitles for one film, so it is kept for that.
/** In percent of what they are by themselves. */
export const subtitleSizes = { small: 75, normal: 100, large: 150 } as const;
export type SubtitleSize = keyof typeof subtitleSizes;
/** One press, and as far as it goes either way, in seconds. */
export const timing = { step: 0.25, most: 30 };
const SIZE = 'coast:subtitle-size', TIMES = 'coast:subtitle-times';
/** For how many files a timing is kept. The ones set last stay. */
const MANY = 50;

export function keptSubtitleSize(): SubtitleSize {
  try { const kept = localStorage.getItem(SIZE) ?? ''; return Object.hasOwn(subtitleSizes, kept) ? kept as SubtitleSize : 'normal'; } catch { return 'normal'; }
}
export function keepSubtitleSize(size: SubtitleSize) { try { localStorage.setItem(SIZE, size); } catch { /* It holds until the page is left. */ } }

type Times = [key: string, seconds: number][];
export function keptSubtitleTimes(): Times {
  try {
    const kept = JSON.parse(localStorage.getItem(TIMES) ?? '[]') as unknown;
    return Array.isArray(kept) ? kept.filter((one): one is Times[number] => Array.isArray(one) && typeof one[0] === 'string' && Number.isFinite(one[1])) : [];
  } catch { return []; }
}
/** With this one set. On time again, it is forgotten. */
export function withSubtitleTime(times: Times, key: string, seconds: number): Times {
  const to = Math.min(timing.most, Math.max(-timing.most, Math.round(seconds / timing.step) * timing.step));
  return [...times.filter(([one]) => one !== key), ...(to ? [[key, to] as Times[number]] : [])].slice(-MANY);
}
export function keepSubtitleTimes(times: Times) { try { localStorage.setItem(TIMES, JSON.stringify(times)); } catch { /* It holds until the page is left. */ } }

type Cue = { startTime: number; endTime: number };
const written = new WeakMap<Cue, Cue>();
/** Moves every line to this much later than it was written, or earlier. Always counted from how it was written, so nothing adds up. */
export function shiftCues(cues: Iterable<Cue>, seconds: number) {
  // A browser puts them in order again with every one that moves, so not while going through them.
  for (const cue of [...cues]) {
    let was = written.get(cue);
    if (!was) { if (!seconds) continue; written.set(cue, (was = { startTime: cue.startTime, endTime: cue.endTime })); }
    if (cue.startTime === was.startTime + seconds) continue;
    cue.startTime = was.startTime + seconds;
    cue.endTime = was.endTime + seconds;
  }
}
