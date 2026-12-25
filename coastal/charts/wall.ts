/** `wide` is the width it would like, in px. A tall one is as high as two low ones. */
export type WallItem = { id: string; wide: number; tall?: boolean };
/** `line` counts low ones down from the top, and `lines` is how many it is high. */
export type Placed = { x: number; wide: number; line: number; lines: 1 | 2 };
type Block = { wide: number; rows: WallItem[][] };

/** Never set out narrower than this, or a picture in it says nothing. by hand: in px, a little more than a column */
const NARROW = 480;

/**
 * Sets things of any width in lines that are always full: every line is stretched or squeezed until it fills the wall, and the
 * breaks fall where that takes the least. Low ones next to each other stack up to the height of a tall one.
 */
export function fits(items: WallItem[], width: number, gap: number): { places: Map<string, Placed>; lines: number } {
  const long = (row: WallItem[]) => row.reduce((sum, { wide }) => sum + wide, 0) + (row.length - 1) * gap;
  const blocks: Block[] = [], places = new Map<string, Placed>(), slim = width <= NARROW;
  for (let i = 0; i < items.length;) {
    if (items[i].tall) { blocks.push({ wide: items[i].wide, rows: [[items[i]]] }); i += 1; continue; }
    const run: WallItem[] = [];
    // by hand: at most four low ones in a run, and on a narrow wall as many as fill two lines
    while (i < items.length && !items[i].tall && run.length < 4 && (run.length < 2 || !slim || long([...run, items[i]]) < width * 2.1)) run.push(items[i++]);
    // Two that fit beside each other on a narrow wall are one line, more than one are cut where the two halves are about as long. by hand: a quarter more than fits can still be squeezed into one line
    if (run.length === 1 || (run.length === 2 && slim && long(run) < width * 1.25)) { blocks.push({ wide: long(run), rows: [run] }); continue; }
    const cuts = run.slice(1).map((_, at) => [run.slice(0, at + 1), run.slice(at + 1)]);
    const rows = cuts.reduce((best, cut) => (Math.abs(long(cut[0]) - long(cut[1])) < Math.abs(long(best[0]) - long(best[1])) ? cut : best));
    blocks.push({ wide: Math.max(...rows.map(long)), rows });
  }
  const cost = [0], from = [0];
  for (let end = 1; end <= blocks.length; end += 1) {
    cost[end] = Infinity;
    for (let start = 0; start < end; start += 1) {
      const row = blocks.slice(start, end), all = row.reduce((sum, { wide }) => sum + wide, 0) + (row.length - 1) * gap, off = Math.log(width / all);
      // On a narrow wall nothing is squeezed in beside something that fills a line by itself: a small one before a big one gets its own line. by hand: the same quarter
      if (slim && row.length > 1 && all > width * 1.25) continue;
      // Squeezed is worse than stretched. by hand: by how much
      const now = cost[start] + off * off * (off < 0 ? 1.6 : 1);
      if (now < cost[end]) { cost[end] = now; from[end] = start; }
    }
  }
  const set: Block[][] = [];
  for (let end = blocks.length; end > 0; end = from[end]) set.unshift(blocks.slice(from[end], end));
  let line = 0;
  for (const row of set) {
    const share = (width - (row.length - 1) * gap) / row.reduce((sum, { wide }) => sum + wide, 0), low = row.length === 1 && row[0].rows.length === 1 && !row[0].rows[0][0].tall;
    let left = 0;
    for (const block of row) {
      const wide = block.wide * share;
      block.rows.forEach((items, i) => {
        const part = (wide - (items.length - 1) * gap) / items.reduce((sum, one) => sum + one.wide, 0);
        let x = left;
        for (const one of items) { places.set(one.id, { x, wide: one.wide * part, line: line + i, lines: low || block.rows.length > 1 ? 1 : 2 }); x += one.wide * part + gap; }
      });
      left += wide + gap;
    }
    line += low ? 1 : 2;
  }
  return { places, lines: line };
}
