import { getContext, onDestroy, setContext, type Snippet } from 'svelte';

const key = Symbol('foot');
type Stands = { foot?: Snippet; hub?: Snippet; blur?: Snippet };
type Foot = { set: (draws: Stands) => void };
export const provideFoot = (foot: Foot) => setContext(key, foot);
/** What a page can be set to stands at its foot, like on every page of Coast. A side of its own goes in the layers for that. */
export function useFoot(foot: Snippet, side: Omit<Stands, 'foot'> = {}) { const on = getContext<Foot>(key); on.set({ foot, ...side }); onDestroy(() => on.set({})); }
