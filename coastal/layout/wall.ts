export type Room = { wide: number; high: number };
/** How `many` posters stand in a room so that all of them are in sight and as large as they can be: how many side by side, and how large each one is. Never lower than `least`, and then the wall is higher than the room. */
export function wallOf(many: number, { wide, high }: Room, gap: number, shape: number, least: number) {
  let best = { across: 1, wide: 0, high: 0 };
  for (let across = 1; across <= many; across++) {
    const one = (wide - gap * (across - 1)) / across, tall = one / shape, rows = Math.ceil(many / across);
    if (tall < least) break;
    best = { across, wide: one, high: tall };
    if (rows * tall + (rows - 1) * gap <= high) break;
  }
  return best;
}
