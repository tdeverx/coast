import { getContext, setContext } from 'svelte';

const key = Symbol('coast-sided');
/** Says to what is in it that this is a `Side`, so a row runs out where that ends. */
export const provideSided = () => setContext(key, true);
/** Call it while the piece is being made. */
export const useSided = () => getContext<boolean | undefined>(key) ?? false;
