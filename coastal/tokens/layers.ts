/**
 * What sits on top of what, from the back of the screen to the front.
 * This list is the only place the order lives. Move a line to move a layer.
 *
 * `covers`: while the layer holds something, nothing underneath it can be used.
 * `flows`: the layer is the page itself, so it scrolls with the window. The rest stay put.
 */
export const layers = [
  { name: 'backdrop' },
  { name: 'content', flows: true },
  { name: 'stage', covers: true },
  { name: 'bar' },
  { name: 'blur' },
  { name: 'hub' },
  { name: 'player' },
  { name: 'dialog', covers: true },
  { name: 'menu' },
  { name: 'toast' },
] as const satisfies readonly { name: string; flows?: true; covers?: true }[];

export type LayerName = (typeof layers)[number]['name'];
