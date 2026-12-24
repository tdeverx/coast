import { getContext, setContext } from 'svelte';

const key = Symbol('coast-aside');
/** What the side, the blur behind it and the pill that opens it know of each other. They stand in layers of their own and move as one. */
export class Aside {
  /** How far a finger has pushed the side away, from 0 to 1. At 0 nobody holds it. */
  held = $state(0);
  /** The face in the side's header that is the one in the pill, for as long as the side is there. */
  face = $state.raw<HTMLElement>();
  /** The face is on its way between the two, so neither of them shows it. */
  away = $state(false);
}
export const provideAside = () => setContext(key, new Aside());
/** Call it while the piece is being made. Outside a `Frame` it has only itself. */
export const useAside = () => getContext<Aside | undefined>(key) ?? new Aside();
