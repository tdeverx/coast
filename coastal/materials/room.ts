import { getContext, setContext } from 'svelte';

const key = Symbol('coast-room');
/** How a surface treats what is in it: it takes its size from it, or gives it all the width there is. */
export type Room = 'fit' | 'fill';
export const provideRoom = (room: { readonly now: Room }) => setContext(key, room);
export const useRoom = () => getContext<{ readonly now: Room } | undefined>(key);
