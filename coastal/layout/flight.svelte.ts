import { getContext, setContext } from 'svelte';

const key = Symbol('coast-flight');
/** A place on the screen, in px. */
export type Spot = { left: number; top: number; width: number; height: number };
/** What the small player and the one that has the whole screen know of each other: it is one picture that goes from one to the other. */
export class Flight {
  /** The large one has it, so the small one goes back into the pill. */
  open = $state(false);
  /** How far the picture is out of the small one, from 0 to 1. One of the two has it, and near the small one they share it, so there are never two to see. */
  out = $state(0);
  /** Where the picture is in the small one now, or where it will stand once that has it back. */
  place = $state.raw<(back: boolean) => Spot | undefined>();
}
/** This near to the small one, the picture there comes up over the one that arrives, or goes from under the one that leaves. */
const NEAR = 0.12;
/** How much there is of the picture in the small one, from 0 to 1. Never quite 0: it is held where the large one says, and at 0 it would go on by itself. */
export const landed = (out: number) => Math.max(0.0001, 1 - out / NEAR);
export const provideFlight = () => setContext(key, new Flight());
/** Call it while the piece is being made. Outside a `Frame` it has only itself. */
export const useFlight = () => getContext<Flight | undefined>(key) ?? new Flight();
