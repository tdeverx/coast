// What stands around a chart. One choice for the whole set, so no widget can bring its own.
import { getContext, setContext } from 'svelte';
export type Surround = 'filled' | 'bare' | 'sheet';
const key = Symbol('surround');
export const setSurround = (now: () => Surround) => setContext(key, now);
export const useSurround = () => (getContext(key) as (() => Surround) | undefined) ?? (() => 'filled' as const);
