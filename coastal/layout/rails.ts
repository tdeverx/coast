/** A story with a line of its own down `Stops`, in its colour. */
export type StopLine = { id: string; colour: string };
/** What `Stops` reads off each `Stop`: whose it is, who runs into it, and where its dot is, in px down the page. A `full` one has no dot, and lines end at its edge. */
export type Halt = { rail?: string; meets: string[]; passed: boolean; y: number; full?: { from: number; to: number } };
export type Drawn = { kind: 'line' | 'bend' | 'dot'; x: number; y: number; wide: number; high: number; colour: string; ahead: boolean; left?: boolean };

/** From its first stop to its last, or to the last one it runs into, counted in stops. */
const reach = (id: string, halts: readonly Pick<Halt, 'rail' | 'meets'>[]) => {
  const own = halts.findIndex(({ rail }) => rail === id);
  return own < 0 ? undefined : { from: own, to: halts.findLastIndex(({ rail, meets }, i) => rail === id || (i > own && meets.includes(id))) };
};
/** Which column each line has. The first one keeps its own. Others that are never there at the same time share one, so there are as few as can be. */
export function columnsOf(rails: readonly StopLine[], halts: readonly Pick<Halt, 'rail' | 'meets'>[]) {
  const columns = new Map<string, number>(), taken: { from: number; to: number }[][] = [];
  const there = rails.flatMap(({ id }, i) => { const span = reach(id, halts); return span ? [{ id, span, first: !i }] : []; }).sort((one, other) => Number(other.first) - Number(one.first) || one.span.from - other.span.from);
  for (const { id, span, first } of there) {
    let column = first ? -1 : taken.findIndex((all, i) => (i > 0 || !there[0]!.first) && all.every(({ from, to }) => span.to < from || span.from > to));
    if (column < 0) column = taken.push([]) - 1;
    taken[column]!.push(span);
    columns.set(id, column);
  }
  return columns;
}
/** Everything there is to draw. `step` is from one column to the next, `turn` how round a line goes over to another, `here` the stop you are at: what comes after it is still ahead. */
export function drawnOf(rails: readonly StopLine[], halts: readonly Halt[], columns: Map<string, number>, { step, turn, here }: { step: number; turn: number; here: number }): Drawn[] {
  const all: Drawn[] = [], x = (id: string) => (columns.get(id)! + 0.5) * step, top = ({ y, full }: Halt) => full?.from ?? y;
  for (const { id, colour } of rails) {
    const span = reach(id, halts);
    if (!span) continue;
    const last = halts[span.to]!, joins = last.rail !== id && !last.full, from = halts[span.from]!, start = from.full ? from.full.to : from.y, end = top(last) - (joins ? turn : 0);
    const now = here < 0 ? end : Math.min(end, Math.max(start, top(halts[here]!)));
    if (now > start) all.push({ kind: 'line', x: x(id), y: start, wide: 0, high: now - start, colour, ahead: false });
    if (end > now) all.push({ kind: 'line', x: x(id), y: now, wide: 0, high: end - now, colour, ahead: true });
    halts.forEach(({ rail, meets, y, full }, i) => {
      if (i <= span.from || full || !rail || rail === id || !meets.includes(id) || !columns.has(rail)) return;
      const to = x(rail);
      all.push({ kind: 'bend', x: Math.min(x(id), to), y: y - turn, wide: Math.abs(x(id) - to), high: turn, colour, ahead: here >= 0 && i > here, left: to < x(id) });
    });
  }
  halts.forEach(({ rail, y, full, passed }) => { if (rail && !full && columns.has(rail)) all.push({ kind: 'dot', x: x(rail), y, wide: 0, high: 0, colour: rails.find(({ id }) => id === rail)!.colour, ahead: !passed }); });
  return all;
}
