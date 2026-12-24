import { getContext, setContext } from 'svelte';

const KEY = Symbol('coastal highlight');
/** The colour clear glass gives, as `Frame` was told it. The value itself is `--highlight`; this says when it changes. */
export const provideHighlight = (read: () => string | undefined) => setContext(KEY, read);
export const useHighlight = () => getContext<(() => string | undefined) | undefined>(KEY) ?? (() => undefined);
