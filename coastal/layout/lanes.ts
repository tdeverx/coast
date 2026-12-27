/** Several stories that run beside each other through the same time, like the parts of a universe. `items` are ids, in order. */
export type Lane = { id: string; name: string; colour: string; items: string[] };
/** Where one story runs into another: from the last of its own before that, to the one it comes up in. */
export type Meeting = { from: string; to: string; colour: string };
export type Sizes = { main: number; side: number; gap: number; step: number; shape: number };
export type Spot = { x: number; row: number; wide: number };

/** Lanes that are never there at the same time share a row, so there are as few rows as can be. Gives the row of each lane, 0 for the main one, and from there one above, one below, and so on. */
export function rowsOf(lanes: Lane[], order: string[]) {
  const at = new Map(order.map((id, i) => [id, i])), rows = new Map<string, number>(), taken: [number, number][][] = [];
  lanes.forEach(({ id, items }, i) => {
    if (!i) return void rows.set(id, 0);
    const from = at.get(items[0]!)!, to = at.get(items.at(-1)!)!;
    let row = taken.findIndex((all) => all.every(([start, end]) => to < start - 1 || from > end + 1));
    if (row < 0) row = taken.push([]) - 1;
    taken[row]!.push([from, to]);
    rows.set(id, row % 2 ? (row + 1) / 2 : -(row / 2 + 1));
  });
  return rows;
}
/** Where each one stands. Time only goes to the right, and two that stand in the same row never touch. */
export function spotsOf(lanes: Lane[], order: string[], { main, side, gap, step, shape }: Sizes) {
  const rows = rowsOf(lanes, order), laneOf = new Map(lanes.flatMap((lane) => lane.items.map((id) => [id, lane] as const)));
  const spots = new Map<string, Spot>(), ends = new Map<number, number>();
  let last = -step;
  for (const id of order) {
    const row = rows.get(laneOf.get(id)!.id)!, wide = (row ? side : main) * shape, x = Math.max(last + step, ends.get(row) ?? 0);
    spots.set(id, { x, row, wide });
    ends.set(row, x + wide + gap);
    last = x;
  }
  return { spots, rows, wide: Math.max(0, ...[...ends.values()]) };
}
