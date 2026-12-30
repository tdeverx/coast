// Where every cover lies in each of the ways to look at them. Only numbers, no looks.
import type { Spot } from '../field.svelte';
import type { Title } from '../data';

export type Box = { x: number; y: number; w: number; h: number };
export type Label = { id: string; x: number; y: number; text?: string; line?: string; art?: string; middle?: boolean };
export type Laid = { spots: Map<string, Spot>; labels: Label[] };
const TALL = 1.5;

/** Every title as large as the time it took. The largest first, in lines that stay as square as they can. */
export function byTime(titles: Title[], box: Box, gap: number): Laid {
  const all = [...titles].sort((a, b) => b.hours - a.hours), spots = new Map<string, Spot>();
  const sum = all.reduce((n, { hours }) => n + hours, 0), share = (box.w * box.h) / sum;
  let { x, y, w, h } = box, i = 0;
  const worst = (row: number[], side: number) => { const s = row.reduce((a, b) => a + b, 0); return Math.max((side * side * Math.max(...row)) / (s * s), (s * s) / (side * side * Math.min(...row))); };
  while (i < all.length) {
    const side = Math.min(w, h), row: number[] = [];
    while (i + row.length < all.length) { const next = all[i + row.length]!.hours * share; if (row.length && worst([...row, next], side) > worst(row, side)) break; row.push(next); }
    const thick = row.reduce((a, b) => a + b, 0) / side;
    let at = 0;
    for (const area of row) { const long = area / thick, one = w >= h ? [x, y + at, thick, long] : [x + at, y, long, thick]; spots.set(all[i]!.id, [one[0]! + gap / 2, one[1]! + gap / 2, one[2]! - gap, one[3]! - gap, 0, 1]); at += long; i += 1; }
    if (w >= h) { x += thick; w -= thick; } else { y += thick; h -= thick; }
  }
  return { spots, labels: [] };
}

/** In columns that stand on the foot. */
export function byStars(titles: Title[], box: Box, gap: number): Laid {
  const cols = Array.from({ length: 10 }, (_, i) => titles.filter(({ stars }) => stars === (i + 1) / 2)), most = Math.max(...cols.map(({ length }) => length)), wide = box.w / 10, high = box.h - 32;
  let best = { w: 0, across: 1 };
  for (let across = 1; across < 5; across += 1) { const w = Math.min((wide - 2 * gap) / across - gap, (high / Math.ceil(most / across) - gap) / TALL); if (w > best.w) best = { w, across }; }
  const { w, across } = best, h = w * TALL, spots = new Map<string, Spot>(), labels: Label[] = [];
  cols.forEach((col, c) => {
    const left = box.x + wide * (c + 0.5) - (across * (w + gap) - gap) / 2;
    col.forEach(({ id }, i) => spots.set(id, [left + (i % across) * (w + gap), box.y + high - (Math.floor(i / across) + 1) * (h + gap) + gap, w, h, 0, 1]));
    labels.push({ id: `star ${c}`, x: box.x + wide * (c + 0.5), y: box.y + high + 12, text: String((c + 1) / 2), middle: true });
  });
  return { spots, labels };
}

/** Round a clock of 24 hours, midnight on top, each as near to its hour as there is room. */
export function byHour(titles: Title[], box: Box, gap: number): Laid {
  const x = box.x + box.w / 2, spots = new Map<string, Spot>(), labels: Label[] = [], sorted = [...titles].sort((a, b) => a.hour - b.hour);
  let y = 0, first = 0;
  // As large as fits: a size is tried, and a smaller one where it goes past the box.
  for (let w = box.w > 700 ? 64 : 40; w > 12; w -= 2) {
    const h = w * TALL; first = w * 3.1; spots.clear();
    const rings = Array.from({ length: 9 }, (_, k) => { const r = first + k * (h + gap); return { r, many: Math.floor((2 * Math.PI * r) / (w + gap)), taken: new Set<number>() }; });
    const at: [string, number, number, number][] = [];
    for (const { id, hour } of sorted) {
      let best = { cost: Infinity, k: 0, slot: 0 };
      rings.forEach(({ r, many, taken }, k) => { for (let slot = 0; slot < many; slot += 1) { if (taken.has(slot)) continue; const off = Math.abs((((slot / many - hour / 24) % 1) + 1.5) % 1 - 0.5) * 2 * Math.PI * r, cost = off + k * h * 0.6; if (cost < best.cost) best = { cost, k, slot }; } });
      const ring = rings[best.k]!; ring.taken.add(best.slot);
      const turn = best.slot / ring.many, r = ring.r + h / 2; at.push([id, Math.sin(turn * 2 * Math.PI) * r, -Math.cos(turn * 2 * Math.PI) * r, turn * 360]);
    }
    const high = [Math.min(...at.map(([, , y]) => y)) - h / 2, Math.max(...at.map(([, , y]) => y)) + h / 2] as const, wide = Math.max(...at.map(([, x]) => Math.abs(x))) + h / 2;
    if (high[1] - high[0] > box.h || wide * 2 > box.w) continue;
    y = box.y + (box.h - high[0] - high[1]) / 2;
    for (const [id, dx, dy, turn] of at) spots.set(id, [x + dx - w / 2, y + dy - h / 2, w, h, turn, 1]);
    break;
  }
  for (const hour of [0, 6, 12, 18]) { const a = (hour / 24) * 2 * Math.PI, r = first * 0.72; labels.push({ id: `hour ${hour}`, x: x + Math.sin(a) * r, y: y - Math.cos(a) * r - 10, text: `${String(hour).padStart(2, '0')}:00`, middle: true }); }
  return { spots, labels };
}

/** Along the year, each as near to its day as there is room, and to the line in the middle. */
export function byDay(titles: Title[], box: Box, gap: number, down: boolean): Laid {
  const along = down ? box.h : box.w, over = (down ? box.w : box.h) - 40;
  let w = 0, places: [Title, number, number][] = [];
  for (let size = down ? 60 : 110; size > 14; size -= 2) {
    const long = (down ? size * TALL : size) + gap, high = (down ? size : size * TALL) + gap, many = Math.floor((over + gap) / high), lines = Array.from({ length: many }, (_, i) => ({ off: (i - (many - 1) / 2) * high, taken: [] as number[] }));
    places = []; let fits = many > 0, worst = 0;
    for (const title of [...titles].sort((a, b) => a.day - b.day)) {
      const wants = (title.day / 365) * (along - long); let best: { cost: number; at: number; line: number } | undefined;
      lines.forEach(({ off, taken }, line) => { for (const at of [wants, ...taken.flatMap((t) => [t + long, t - long])]) { if (at < 0 || at > along - long || taken.some((t) => Math.abs(t - at) < long - 0.01)) continue; const cost = Math.abs(at - wants) * 2 + Math.abs(off) * 0.5; if (!best || cost < best.cost) best = { cost, at, line }; } });
      if (!best) { fits = false; break; }
      lines[best.line]!.taken.push(best.at); worst = Math.max(worst, Math.abs(best.at - wants)); places.push([title, best.at, lines[best.line]!.off]);
    }
    if (fits && worst < along * 0.05) { w = size; break; }
  }
  const h = w * TALL, spots = new Map<string, Spot>(), middle = (down ? box.x + 40 : box.y) + over / 2;
  for (const [{ id }, at, off] of places) spots.set(id, down ? [middle + off - w / 2, box.y + at, w, h, 0, 1] : [box.x + at, middle + off - h / 2, w, h, 0, 1]);
  const labels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].map((text, i) => ({ id: `month ${i}`, x: down ? box.x : box.x + (along * i) / 12, y: down ? box.y + (along * i) / 12 : box.y + box.h - 20, text }));
  return { spots, labels };
}

const grouped = (titles: Title[], of: (title: Title) => string) => { const all = new Map<string, Title[]>(); for (const title of titles) { const name = of(title); if (name) all.set(name, [...(all.get(name) ?? []), title]); } return [...all].map(([name, list]) => ({ name, list: list.sort((a, b) => b.hours - a.hours), hours: list.reduce((n, { hours }) => n + hours, 0) })).sort((a, b) => b.hours - a.hours); };

/** In a bunch for each genre: what took the longest is in the middle and in front. */
export function byGenre(titles: Title[], box: Box): Laid {
  const groups = grouped(titles, ({ genre }) => genre), across = box.w > box.h * 1.3 ? 3 : 2, down = Math.ceil(groups.length / across), w = box.w / across, h = box.h / down, spots = new Map<string, Spot>(), labels: Label[] = [], most = groups[0]!.hours;
  groups.forEach(({ name, list, hours }, g) => {
    const x = box.x + w * ((g % across) + 0.5), y = box.y + h * (Math.floor(g / across) + 0.5) - 14, size = Math.min(w / 2.9, h / 2.1) * (0.72 + 0.28 * Math.sqrt(hours / most));
    list.forEach(({ id }, i) => { const a = i * 2.39996 - 0.6, r = i ? size * (0.3 + 0.115 * Math.sqrt(i)) : 0, tall = size * (i ? Math.max(0.36, 0.72 - i * 0.03) : 1.05), wide = tall / TALL; spots.set(id, [x + Math.cos(a) * r * 1.75 - wide / 2, y + Math.sin(a) * r * 0.75 - tall / 2, wide, tall, i ? Math.cos(a) * 9 : 0, 1]); });
    labels.push({ id: `genre ${name}`, x, y: y + h / 2 - 12, text: name, line: `${Math.round(hours)}h`, middle: true });
  });
  return { spots, labels };
}

/** Hanging under whoever they were watched with. */
export function byFriend(titles: Title[], box: Box, gap: number, faces: Map<string, string>, you: string): Laid {
  const groups = grouped(titles, ({ friend }) => friend || 'You'), wide = box.w / groups.length, most = Math.max(...groups.map(({ list }) => list.length)), spots = new Map<string, Spot>(), labels: Label[] = [], high = box.h - 84;
  let best = { w: 0, across: 1 };
  for (let across = 1; across < 7; across += 1) { const w = Math.min((wide - gap) / across - gap, (high / Math.ceil(most / across) - gap) / TALL); if (w > best.w) best = { w, across }; }
  const { w, across } = best, h = w * TALL;
  groups.forEach(({ name, list, hours }, g) => {
    const middle = box.x + wide * (g + 0.5);
    const many = Math.min(across, Math.ceil(Math.sqrt(list.length)));
    list.forEach(({ id }, i) => { const line = Math.floor(i / many), row = Math.min(many, list.length - line * many); spots.set(id, [middle - (row * (w + gap) - gap) / 2 + (i % many) * (w + gap), box.y + 84 + line * (h + gap), w, h, 0, 1]); });
    labels.push({ id: `friend ${name}`, x: middle, y: box.y, text: name === 'You' ? 'On your own' : name, line: `${Math.round(hours)}h`, art: name === 'You' ? you : faces.get(name), middle: true });
  });
  return { spots, labels };
}
