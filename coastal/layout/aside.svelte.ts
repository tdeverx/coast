import { getContext, setContext } from 'svelte';

const key = Symbol('coast-aside');
/** What the side, the blur behind it and the pill that opens it know of each other. They stand in layers of their own and move as one. */
export class Aside {
  /** It is open and has to close before anything beside it can be used. Until then the page stays where it is. */
  over = $state(false);
  /** The same, until the last of it is out of sight. That long a hero plays no trailer. */
  near = $state(false);
  /** A sliver of it stays while it is closed, so the page leaves room for that. */
  rail = $state(false);
  /** It stands in its place, and until it is out of sight. Only then does a hero change back to its picture, or every glass over it would be drawn anew while the side comes in. */
  there = $state(false);
  /** How far down a small player reaches when nobody is at it, in px. What is down the right goes on under it. */
  past = $state(0);
  /** How far down a pill that stands upright reaches at rest, in px. What is under it in the same column starts there. */
  pill = $state(0);
  /** A page of it is open beside the strip while it is closed itself. What the pill has to say waits for that too. */
  page = $state(false);
  /** How far a finger has pushed the side away, from 0 to 1. At 0 nobody holds it. */
  held = $state(0);
  /** The face in the side's header that is the one in the pill, for as long as the side is there. */
  face = $state.raw<HTMLElement>();
  /** The same for a `Stage` where people pick who they are. While that is there, it goes before the one in the side. */
  whole = $state.raw<HTMLElement>();
  /** The face is on its way between the two, so neither of them shows it. */
  away = $state(false);
}
export const provideAside = () => setContext(key, new Aside());
/** Call it while the piece is being made. Outside a `Frame` it has only itself. */
export const useAside = () => getContext<Aside | undefined>(key) ?? new Aside();
