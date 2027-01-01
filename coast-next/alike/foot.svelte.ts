import { getContext, onDestroy, setContext, type Snippet } from 'svelte';

const key = Symbol('foot');
type Foot = { set: (draws?: Snippet) => void };
export const provideFoot = (foot: Foot) => setContext(key, foot);
/** What a page can be set to stands at its foot, as on every page of Coast. */
export function useFoot(foot: Snippet) { const on = getContext<Foot>(key); on.set(foot); onDestroy(() => on.set()); }
