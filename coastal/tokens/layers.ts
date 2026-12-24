/**
 * What sits on top of what, from the back of the screen to the front.
 * This list is the only place the order lives. Move a line to move a layer.
 *
 * `covers`: while the layer holds something, nothing underneath it can be used.
 * `first`: read and tabbed to before the layer it names, for what opens that layer.
 * `flows`: the layer is the page itself, so it scrolls with the window. The rest stay put.
 */
export const layers = [
  { name: 'backdrop' },
  { name: 'content', flows: true },
  { name: 'stage', covers: true },
  { name: 'bar' },
  { name: 'blur' },
  { name: 'hub' },
  // Over the hub and its blurs, so nothing ever softens it. It opens the hub, so it comes before it.
  { name: 'pill', first: 'hub' },
  { name: 'player' },
  // Rain and snow land on all of the above, and never on what asks for an answer.
  { name: 'weather' },
  { name: 'dialog', covers: true },
  { name: 'menu' },
  { name: 'toast' },
] as const satisfies readonly { name: string; flows?: true; covers?: true; first?: string }[];

export type LayerName = (typeof layers)[number]['name'];

/** The same layers in the order they are read and tabbed through, each with its place in the stack. */
export const reading = layers.map((layer, z) => ({ layer, z })).sort((a, b) => place(a) - place(b));
function place({ layer, z }: { layer: (typeof layers)[number]; z: number }) {
  return 'first' in layer ? layers.findIndex(({ name }) => name === layer.first) - 0.5 : z;
}
