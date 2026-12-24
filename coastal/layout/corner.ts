import { getContext, setContext } from 'svelte';

const key = Symbol('coast-corner');
/** What the pill tells whatever it stands in the corner of: how wide it is at rest, in px, and whether it says something now. */
export type InCorner = { width: number; saying: boolean };
export const provideCorner = (corner: { tell(now: InCorner): void }) => setContext(key, corner);
export const useCorner = () => getContext<{ tell(now: InCorner): void } | undefined>(key);
