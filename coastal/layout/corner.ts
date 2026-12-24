import { getContext, setContext } from 'svelte';

const key = Symbol('coast-corner');
/** What the pill tells whatever it stands in the corner of: how wide it is at rest, in px, whether it says something now, and whether it is away, over at the side or not shown, and there is nothing to stand round. */
export type InCorner = { width: number; saying: boolean; gone: boolean };
/** `full` says whether something is drawn round the pill now, or it stands there alone. */
export type Corner = { tell(now: InCorner): void; readonly full: boolean };
export const provideCorner = (corner: Corner) => setContext(key, corner);
export const useCorner = () => getContext<Corner | undefined>(key);
