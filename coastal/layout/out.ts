type Box = { left: number; top: number; width: number; height: number };
type Sides = { left: number; top: number; right: number; bottom: number };
const within = (value: number, low: number, high: number) => Math.max(low, Math.min(value, high));

/** Where a card of this size stands once it is out of its row: its middle on the middle of the one it came from. It gives way only to what is `free`, sideways as far as it has to, and up or down no further than the edges of its row. So what is taller than the row always covers all of it, and what is lower stays inside it, also when that leaves a part of it off the screen. */
export function outOf(card: Box, { width, height }: { width: number; height: number }, free: Sides) {
  const foot = card.top + card.height - height, middle = card.top + (card.height - height) / 2;
  return {
    left: within(card.left + (card.width - width) / 2, free.left, free.right - width),
    top: within(within(middle, free.top, free.bottom - height), Math.min(card.top, foot), Math.max(card.top, foot)),
  };
}
