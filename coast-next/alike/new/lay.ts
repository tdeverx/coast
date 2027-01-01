// Where every cover lies in each of the ways to look at them. Only numbers, no looks.
import type { Spot } from '../field.svelte';
import type { Pair, Title } from '../taste.svelte';

export type Box = { x: number; y: number; w: number; h: number };
export type Label = { id: string; x: number; y: number; text?: string; line?: string; who?: 'you' | 'them'; to?: 'left' | 'middle' | 'right' };
export type Laid = { spots: Map<string, Spot>; labels: Label[]; line?: [number, number, number, number] };
const TALL = 1.5, HEAD = 60;

/** As many as there are, as large as fits in the box, in the middle of it or from one side. */
function fill(titles: Title[], box: Box, gap: number, most: number, from: 'left' | 'middle' | 'right', spots: Map<string, Spot>) {
  if (!titles.length) return 0;
  let w = most, across = 1;
  for (; w > 14; w -= 1) { across = Math.max(1, Math.floor((box.w + gap) / (w + gap))); if (Math.ceil(titles.length / across) * (w * TALL + gap) - gap <= box.h) break; }
  const h = w * TALL, lines = Math.ceil(titles.length / across);
  titles.forEach(({ id }, i) => {
    const line = Math.floor(i / across), here = line === lines - 1 ? titles.length - line * across : across, wide = here * (w + gap) - gap, left = from === 'left' ? box.x : from === 'right' ? box.x + box.w - wide : box.x + (box.w - wide) / 2;
    spots.set(id, [left + (i % across) * (w + gap), box.y + line * (h + gap), w, h, 0, 1]);
  });
  return w;
}

/** What only you have seen on the left, only them on the right, and what you share in the middle, larger. On a phone they stand under each other. */
export function bySide(pair: Pair, box: Box, phone: boolean): Laid {
  const spots = new Map<string, Spot>(), gap = phone ? 4 : 8, parts = [{ of: pair.onlyYou, size: 1 }, { of: pair.both as Title[], size: 2.2 }, { of: pair.onlyThem, size: 1 }];
  // by hand: a shared one takes a little over twice the room, and a side with little in it still has room for its name
  const sum = parts.reduce((n, { of, size }) => n + of.length * size, 0), shares = parts.map(({ of, size }) => Math.max(0.16, (of.length * size) / sum)), whole = shares.reduce((a, b) => a + b, 0), labels: Label[] = [];
  const names = [`Only you`, 'Both of you', `Only ${pair.who}`], between = phone ? 12 : 40, room = (phone ? box.h : box.w) - 2 * between;
  // The ones you share are laid out first: nothing on a side is larger than about two thirds of those.
  let at = phone ? box.y : box.x;
  const wides = fill(pair.both, { x: 0, y: 0, w: (room * shares[1]!) / whole, h: box.h - HEAD }, gap, 150, 'middle', new Map());
  parts.forEach(({ of }, i) => {
    const long = (room * shares[i]!) / whole, from = phone ? 'left' as const : (['left', 'middle', 'right'] as const)[i]!;
    if (phone) { fill(of, { x: box.x, y: at + 24, w: box.w, h: long - 24 }, gap, 90, 'left', spots); labels.push({ id: names[i]!, x: box.x, y: at, text: `${names[i]}, ${of.length}` }); }
    else { fill(of, { x: at, y: box.y + HEAD, w: long, h: box.h - HEAD }, gap, i === 1 || !wides ? 150 : Math.max(40, wides * 0.68), from, spots); labels.push({ id: names[i]!, x: i === 0 ? at : i === 1 ? at + long / 2 : at + long, y: box.y, text: names[i], line: String(of.length), who: i === 1 ? undefined : i ? 'them' : 'you', to: from }); }
    at += long + between;
  });
  return { spots, labels };
}

/** Your stars from left to right, theirs from the foot up. On the line from corner to corner you agree. */
export function byStars(pair: Pair, box: Box, phone: boolean): Laid {
  const spots = new Map<string, Spot>(), least = Math.min(...pair.both.flatMap(({ you, them }) => [you, them]), 4), steps = (5 - least) * 2 + 1, foot = 52, top = box.y + foot, cell = { w: box.w / steps, h: (box.h - 2 * foot) / steps };
  const cells = Map.groupBy(pair.both, ({ you, them }) => `${you} ${them}`), h = Math.min(cell.h * (phone ? 0.95 : 1) - 4, 120), w = h / TALL;
  for (const own of cells.values()) {
    const { you, them } = own[0]!, step = own.length > 1 ? Math.min(w + 4, (cell.w - w - 4) / (own.length - 1)) : 0, x = box.x + (you - least) * 2 * cell.w + (cell.w - w - step * (own.length - 1)) / 2, y = top + (5 - them) * 2 * cell.h;
    own.forEach(({ id }, i) => spots.set(id, [x + i * step, y, w, h, 0, 1]));
  }
  return {
    spots, line: [box.x + cell.w / 2, box.y + box.h - foot - cell.h / 2, box.x + box.w - cell.w / 2, top + cell.h / 2],
    labels: [{ id: 'them', x: box.x, y: box.y, who: 'them', text: phone ? undefined : `Only ${pair.who} loves it` }, { id: 'you', x: box.x + box.w, y: box.y + box.h - foot + 8, who: 'you', text: phone ? undefined : 'Only you love it', to: 'right' }],
  };
}

/** A column for each kind. What you share stands on the middle line, yours goes up from there and theirs down. */
export function byKind(pair: Pair, box: Box, phone: boolean): Laid {
  const spots = new Map<string, Spot>(), labels: Label[] = [], kinds = [...Map.groupBy([...pair.both, ...pair.onlyYou, ...pair.onlyThem], ({ genre }) => genre)].sort((a, b) => b[1].length - a[1].length).slice(0, phone ? 5 : 9).map(([name, all]) => ({ name, both: all.filter(({ stars }) => stars.you !== undefined && stars[pair.who] !== undefined), you: all.filter(({ stars }) => stars[pair.who] === undefined), them: all.filter(({ stars }) => stars.you === undefined) }));
  const wide = box.w / kinds.length, gap = 4, high = box.h - 28 - HEAD, rows = (n: number, across: number) => Math.ceil(n / across);
  let best = { w: 0, across: 1 };
  for (let across = 1; across < 6; across += 1) { const up = Math.max(...kinds.map(({ both, you }) => rows(both.length, across) / 2 + rows(you.length, across))), down = Math.max(...kinds.map(({ both, them }) => rows(both.length, across) / 2 + rows(them.length, across))), w = Math.min((wide - 12) / across - gap, (high - 32) / (up + down) / TALL - gap); if (w > best.w) best = { w, across }; }
  const { w, across } = best, h = w * TALL, put = (all: Title[], left: number, y: number, up: boolean) => all.forEach(({ id }, i) => { const line = Math.floor(i / across), here = Math.min(across, all.length - line * across); spots.set(id, [left + (wide - here * (w + gap) + gap) / 2 + (i % across) * (w + gap), y + (up ? -(line + 1) * (h + gap) : line * (h + gap)), w, h, 0, 1]); });
  const up = Math.max(...kinds.map(({ both, you }) => rows(both.length, across) / 2 + rows(you.length, across))) * (h + gap) + 16, middle = box.y + HEAD + up;
  kinds.forEach(({ name, both, you, them }, i) => {
    const left = box.x + i * wide, half = (rows(both.length, across) * (h + gap)) / 2;
    put(both, left, middle - half, false); put(you, left, middle - half - 12, true); put(them, left, middle + half + 12, false);
    labels.push({ id: name, x: left + wide / 2, y: box.y + box.h - 20, text: name, to: 'middle' });
  });
  return { spots, labels: [...labels, ...(phone ? [{ id: 'you', x: box.x, y: box.y, text: 'Only you, up' }, { id: 'them', x: box.x + box.w, y: box.y, text: `Only ${pair.who}, down`, to: 'right' as const }] : [{ id: 'you', x: box.x, y: box.y, who: 'you' as const, text: 'Only you, up' }, { id: 'them', x: box.x + box.w, y: box.y, who: 'them' as const, text: `Only ${pair.who}, down`, to: 'right' as const }])] };
}
