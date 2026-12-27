import { getContext, setContext } from 'svelte';

const key = Symbol('coast-stops');
/** Which `Stop` you are at. */
export const provideStops = (at: () => string) => setContext(key, at);
export const useStops = () => getContext<(() => string) | undefined>(key);
