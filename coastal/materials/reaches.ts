/** Where glass that gives is drawn, in px of what it stands in. Under a pointer or a hand it is larger than its box, and nothing but the glass itself knows. */
type Size = { width: number; height: number };
type Box = Size & { x: number; y: number };
const drawn = new WeakMap<Element, { glass: Box; own: Size }>();

/** This glass is drawn here now, on a piece that is this large by itself. */
export const reaches = (node: Element, glass: Box, own: Size) => { drawn.set(node, { glass, own }); };

/** Where a piece is seen on the screen. For glass that gives that is where the glass is, for anything else its box. */
export function seenAt(node: HTMLElement): Box {
  const { x, y, width, height } = node.getBoundingClientRect(), last = drawn.get(node);
  // Of another size by now, what the glass said is out of date.
  if (!last?.own.width || last.own.width !== node.offsetWidth || last.own.height !== node.offsetHeight) return { x, y, width, height };
  const { glass, own } = last, across = width / own.width, down = height / own.height;
  return { x: x + glass.x * across, y: y + glass.y * down, width: glass.width * across, height: glass.height * down };
}
