/** How often a film was asked again for its picture at the place it stands at. Several mirrors can show one film. */
const again = new WeakMap<HTMLVideoElement, { at: number; times: number }>();
/** Where a film was when it last gave the right picture. One that still stands there can be drawn by a new mirror at once. */
const right = new WeakMap<HTMLVideoElement, number>();
const near = (a: number | undefined, b: number) => a !== undefined && Math.abs(a - b) <= 0.5;

/**
 * Calls `draw` when the film has a new picture to give, and never sooner. Whoever draws a film that is loading or jumping
 * waits for its picture, and Safari stops the whole page for that, sometimes for good. So it is drawn only once the film
 * itself tells of a picture, and only when that picture belongs to where the film is.
 *
 * After a jump forward while it stands still, Safari tells of the picture from before the jump and then of none. A step back
 * of a tenth of a second makes it tell of the right one. `silent` is called for a film that tells of nothing at all. `frames` is the one from `linked.svelte.ts`, so it is drawn in step
 * with everything else.
 */
export function pictures(film: HTMLVideoElement, draw: () => void, frames: (step: () => boolean) => () => void, silent: () => void = () => {}) {
  let there = near(right.get(film), film.currentTime), shown = false, asked = 0, last = film.currentTime, untold = 0, timer: ReturnType<typeof setTimeout> | undefined;
  const stop = new AbortController();
  const on = (name: string, does: () => void) => film.addEventListener(name, does, { signal: stop.signal });
  const ask = () => { film.cancelVideoFrameCallback(asked); asked = film.requestVideoFrameCallback(came); };
  const came = (_: number, { mediaTime }: { mediaTime: number }) => {
    untold = 0;
    if (near(mediaTime, film.currentTime)) there = true;
    ask();
  };
  const stepBack = () => {
    if (there || shown || !film.paused || film.seeking || film.readyState < 2) return;
    let tries = again.get(film);
    if (!tries || !near(tries.at, film.currentTime)) again.set(film, tries = { at: film.currentTime, times: 0 });
    // by hand: this step worked in Safari in every jump tried, one to the very same place did not, and three stay hard to notice.
    if (tries.times++ < 3) film.currentTime = Math.max(0, film.currentTime - 0.1);
    else silent();
  };
  // by hand: a moment for the film to tell of the right picture by itself, before it is moved.
  const soon = () => { clearTimeout(timer); timer = setTimeout(stepBack, 150); };
  on('seeking', () => { there = false; right.delete(film); clearTimeout(timer); if (film.paused) shown = false; });
  on('seeked', soon);
  on('pause', soon);
  // What was asked of the film before is not always kept for the next one.
  on('emptied', () => { there = shown = false; right.delete(film); clearTimeout(timer); ask(); });
  const still = frames(() => {
    const now = film.currentTime, ran = now - last;
    last = now;
    // by hand: one that has run for a second and told of nothing told of nothing later either, and a step over half a second is a jump
    if (!film.paused && !film.seeking && film.readyState >= 3 && ran > 0 && ran < 0.5 && (untold += ran) >= 1) silent();
    if (there && !film.seeking && film.readyState >= 2) { there = false; shown = true; right.set(film, film.currentTime); again.delete(film); draw(); }
    return true;
  });
  ask();
  soon();
  return () => { still(); clearTimeout(timer); film.cancelVideoFrameCallback(asked); stop.abort(); };
}
