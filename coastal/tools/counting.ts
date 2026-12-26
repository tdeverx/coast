import { hearGlass } from '../materials/working';
import { frameCounter } from './frames';
import type { Counted } from './severity';

const REMEMBERS = 10_000;

/** What the page loads. Never what was asked for, only how long it took and how much it was. */
function loading() {
  let answers: { at: number; took: number }[] = [], pictures = 0, page = location.pathname;
  const seen = (entries: PerformanceEntryList) => {
    for (const one of entries as PerformanceResourceTiming[]) {
      // Until the answer starts, since a stream stays open for as long as it is listened to.
      if (/^(fetch|xmlhttprequest)$/.test(one.initiatorType)) answers.push({ at: one.responseEnd, took: (one.responseStart || one.responseEnd) - one.startTime });
      else if (/^(img|image|css)$/.test(one.initiatorType)) pictures += one.transferSize;
    }
  };
  const observer = new PerformanceObserver((list) => seen(list.getEntries()));
  observer.observe({ type: 'resource', buffered: true });
  return {
    read(now: number) {
      if (page !== location.pathname) { page = location.pathname; pictures = 0; }
      answers = answers.filter(({ at }) => at > now - REMEMBERS);
      return { answer: answers.length ? Math.max(...answers.map(({ took }) => took)) : undefined, pictures };
    },
    stop: () => observer.disconnect(),
  };
}

/** The largest film that plays, over the last ten seconds. */
function filming() {
  const seen = new WeakMap<HTMLVideoElement, { at: number; all: number; lost: number }[]>();
  return (now: number): Counted['film'] => {
    const film = [...document.querySelectorAll('video')].filter(({ paused, readyState }) => !paused && readyState > 1).sort((a, b) => b.videoWidth - a.videoWidth)[0];
    if (!film) return;
    const quality = film.getVideoPlaybackQuality?.(), past = seen.get(film) ?? [];
    seen.set(film, past);
    past.push({ at: now, all: quality?.totalVideoFrames ?? 0, lost: quality?.droppedVideoFrames ?? 0 });
    while (past[0]!.at < now - REMEMBERS) past.shift();
    const first = past[0]!, last = past.at(-1)!;
    let end = film.currentTime;
    for (let i = 0; i < film.buffered.length; i += 1) if (film.buffered.start(i) <= film.currentTime + 0.1) end = Math.max(end, film.buffered.end(i));
    return { shown: last.all - first.all, dropped: last.lost - first.lost, ahead: end - film.currentTime, whole: end >= film.duration - 1 };
  };
}

/** Counts all there is to count. `frame` with every frame, `read` for what it comes to since the last time. */
export function counting() {
  const frames = frameCounter(), load = loading(), film = filming();
  let took: number[] = [], redrawn = 0;
  const deaf = hearGlass({ took: (ms) => took.push(ms), drew: (count) => { redrawn = Math.max(redrawn, count); } });
  return {
    frame: frames.frame,
    restart: frames.restart,
    read(now: number): Counted {
      const glass = took.length ? { redrawn, each: took.reduce((sum, one) => sum + one, 0) / took.length, most: Math.max(...took) } : undefined;
      took = []; redrawn = 0;
      return { ...frames.screen(), glass, ...load.read(now), film: film(now) };
    },
    stop() { deaf(); load.stop(); },
  };
}
