/**
 * Calls `draw` when the film has a new picture to give, and never sooner. A film that is loading or jumping can say that it
 * is ready before its picture is there. Whoever draws it then waits for that picture, and Safari stops the whole page for
 * it, sometimes for good. `frames` is the one from `linked.svelte.ts`, so it is drawn in step with everything else.
 */
export function pictures(film: HTMLVideoElement, draw: () => void, frames: (step: () => boolean) => () => void) {
  // One that stands still has its picture already and tells of no new one.
  let there = film.readyState >= 2 && !film.seeking, asked = 0;
  const came = () => { there = true; ask(); };
  const ask = () => { film.cancelVideoFrameCallback(asked); asked = film.requestVideoFrameCallback(came); };
  // What was asked of the film before is not always kept for the next one.
  const next = () => { there = false; ask(); };
  const still = frames(() => {
    if (there && !film.seeking && film.readyState >= 2) { there = false; draw(); }
    return true;
  });
  ask();
  film.addEventListener('emptied', next);
  return () => { still(); film.cancelVideoFrameCallback(asked); film.removeEventListener('emptied', next); };
}
