import { getContext, setContext } from 'svelte';

const key = Symbol('coast-flight');
/** A place on the screen, in px. */
export type Spot = { left: number; top: number; width: number; height: number };
/** What the small player and the one that has the whole screen know of each other: it is one picture that goes from one to the other. */
export class Flight {
  /** The large one has it, so the small one goes back into the pill. */
  open = $state(false);
  /** How far the picture is out of the small one, from 0 to 1. */
  out = $state(0);
  /** Where the large one is now. */
  large = $state.raw<() => Spot | undefined>();
  /** Where the picture is in the small one now, or where it will stand once that has it back. */
  place = $state.raw<(back: boolean) => Spot | undefined>();
}
/** On its way between the two. The small one is then a window on the large one, so there is one picture, in and out of the glass. */
export const flies = (out: number) => out > 0 && out < 1;
/** Where the large picture is, seen from a frame. The frame may be lifted or pressed, so `scale` is how much larger it looks than it is. */
export const through = (large: Spot, frame: Spot, scale: number): Spot => ({ left: (large.left - frame.left) / scale, top: (large.top - frame.top) / scale, width: large.width / scale, height: large.height / scale });
export const provideFlight = () => setContext(key, new Flight());
/** Call it while the piece is being made. Outside a `Frame` it has only itself. */
export const useFlight = () => getContext<Flight | undefined>(key) ?? new Flight();
