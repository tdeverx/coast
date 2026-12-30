/**
 * Coast: runs something once nothing has asked for it for a few turns, still before the screen's next picture.
 *
 * A list that finds its places measures, moves and measures again, all before the screen shows any of it. With the glass
 * drawn at every turn, opening a long one took eight pictures of glass for one on the screen.
 */

/** How many turns nothing may ask. Waiting for a component to be up to date takes a handful. */
const CALM_TURNS = 16;

export function whenCalm(run: () => void): () => void {
  let left = 0;
  const turn = () => {
    left -= 1;
    if (left > 0) queueMicrotask(turn);
    else run();
  };
  return () => {
    const waiting = left > 0;
    left = CALM_TURNS;
    if (!waiting) queueMicrotask(turn);
  };
}
