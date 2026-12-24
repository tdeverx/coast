import { getContext, setContext } from 'svelte';

const key = Symbol('coast-flight');
/** A place on the screen, in px. */
export type Spot = { left: number; top: number; width: number; height: number };
/** What the small player and the one that has the whole screen know of each other: it is one picture that goes from one to the other. */
export class Flight {
  /** The large one has it, so the small one goes back into the pill. */
  open = $state(false);
  /** Where the picture is in the small one now, or where it will stand once that has it back. */
  place = $state.raw<(back: boolean) => Spot | undefined>();
}
export const provideFlight = () => setContext(key, new Flight());
/** Call it while the piece is being made. Outside a `Frame` it has only itself. */
export const useFlight = () => getContext<Flight | undefined>(key) ?? new Flight();
