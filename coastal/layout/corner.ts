import { getContext, setContext } from 'svelte';

const key = Symbol('coast-corner');
/** What the pill tells whatever it stands in the corner of: how wide it is at rest, in px, and whether it says something now. */
export type InCorner = { width: number; saying: boolean };
/** `full` says whether something is drawn round the pill now, or it stands there alone. */
export type Corner = { tell(now: InCorner): void; readonly full: boolean };
export const provideCorner = (corner: Corner) => setContext(key, corner);
export const useCorner = () => getContext<Corner | undefined>(key);
