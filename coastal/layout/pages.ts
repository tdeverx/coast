/** How a page came about: over the one before, or back to one that lay under it. `side` is where the upper of the two comes from or goes to. `down` is how far down the one that comes was left, in px, so it is long enough to go back there before all of it is in. */
export type Turned = { back: boolean; side: 'down' | 'left' | 'right'; down?: number };
