// Puts one page on a canvas, which is what the 3D book prints on its paper.
import { plainPaper } from '../reader/physical/paper';
import { GLUED, SPACE, type Chapter, type Found, type Style } from './book';
import { blockOf, inlineOf, sizeOf, words, type Box, type Font, type Look, type Sheet } from './layout';

/** What the paper and the print look like. These are the book, not the app round it. Neither these colours nor the faces below are approved for the design system yet. */
export type Paper = { id: string; name: string; paper: string; ink: string; quiet: string; mark: string; edge: string; block: string; lines: [string, string]; /** Pictures are as dark as the paper. */ dark?: boolean };
export const papers: [Paper, ...Paper[]] = [
  { id: 'paper', name: 'Paper', ink: '#2a251e', quiet: '#8d8373', mark: '#f6cf6b', ...plainPaper },
  { id: 'white', name: 'White', paper: '#fdfdfb', ink: '#1c1c1e', quiet: '#8a8a8e', mark: '#ffd968', edge: '#f1f1ee', block: '#f1f1ee', lines: ['#d9d9d5', '#e6e6e2'] },
  { id: 'night', name: 'Night', paper: '#191817', ink: '#cdc6b8', quiet: '#7b756a', mark: '#7a5c17', edge: '#24221f', block: '#24221f', lines: ['#151412', '#2e2b27'], dark: true },
];
export type Face = { id: string; name: string; family: string; weight: number; strong: number };
export const faces: [Face, ...Face[]] = [
  { id: 'literata', name: 'Literata', family: 'Literata', weight: 400, strong: 700 },
  { id: 'source', name: 'Source Serif', family: 'Source Serif 4', weight: 400, strong: 700 },
  { id: 'inter', name: 'Inter', family: 'Inter', weight: 430, strong: 700 },
  { id: 'atkinson', name: 'Atkinson', family: 'Atkinson Hyperlegible', weight: 400, strong: 700 },
];
export const paperOf = (id: string) => papers.find((one) => one.id === id) ?? papers[0];
export const faceOf = (id: string) => faces.find((one) => one.id === id) ?? faces[0];
export const fontOf = (face: Face, size: number, { strong, slant, mono, caps }: Style = {}) => `${slant ? 'italic ' : ''}${caps ? 'small-caps ' : ''}${strong ? face.strong : face.weight} ${size}px ${mono ? 'ui-monospace, monospace' : `"${face.family}", serif`}`;

type Pen = CanvasRenderingContext2D;
/** A picture that is ready to be drawn. */
export type Drawn = CanvasImageSource;
export type Setting = { box: Box; look: Look; face: Face; font: Font; paper: Paper; chapters: Chapter[] };

/** A left page has its wide margin on the left. */
const edges = (box: Box, left: boolean) => ({ from: left ? box.outer : box.inner, to: box.width - (left ? box.inner : box.outer) });

/** The pictures on a page, so they can be fetched before it is drawn. */
export function picturesOn(sheet: Sheet, chapter: Chapter) {
  const all = words(chapter), some = new Set<number>();
  for (const line of sheet.lines) {
    const { picture } = blockOf(chapter, line);
    if (picture !== undefined) some.add(picture);
    for (let i = line.from; i < line.to; i++) { const inside = all.styles[all.style[i]!]!.picture; if (inside !== undefined) some.add(inside); }
  }
  return [...some].map((i) => chapter.pictures[i]!.href);
}

function sheetOn(canvas: HTMLCanvasElement, { box, paper }: Pick<Setting, 'box' | 'paper'>, scale: number): Pen {
  canvas.width = Math.round(box.width * scale); canvas.height = Math.round(box.height * scale);
  const pen = canvas.getContext('2d', { alpha: false })!;
  pen.scale(scale, scale);
  pen.fillStyle = paper.paper;
  pen.fillRect(0, 0, box.width, box.height);
  pen.textBaseline = 'alphabetic';
  return pen;
}
export const blank = (canvas: HTMLCanvasElement, set: Pick<Setting, 'box' | 'paper'>) => { sheetOn(canvas, set, 0.5); return canvas; };

/** Where each word of a line stands, from the left edge of the page. */
export function* spots(sheet: Sheet, set: Setting, left: boolean) {
  const chapter = set.chapters[sheet.chapter]!, all = words(chapter), widths = set.font.of(chapter, all), { from, to } = edges(set.box, left);
  for (const line of sheet.lines) {
    const block = blockOf(chapter, line), size = set.look.size * (block.scale ?? 1), space = set.font.space * size;
    let x = from + line.x;
    for (let i = line.from; i < line.to; i++) {
      if (i > line.from && (all.gap[i] === SPACE || all.gap[i] === GLUED)) x += space + line.more;
      const wide = widths[i]! * size;
      yield { line, word: i, size, x: chapter.back ? from + to - x - wide : x, wide };
      x += wide;
    }
  }
}

export function draw(canvas: HTMLCanvasElement, sheet: Sheet, number: number, set: Setting, { scale, left = false, found, picture }: { scale: number; left?: boolean; found?: Found; /** The pictures that are ready, by where they are in the book. */ picture?: (href: string) => Drawn | undefined }) {
  const { box, face, paper, chapters } = set, { from, to } = edges(box, left), chapter = chapters[sheet.chapter]!, all = words(chapter), pen = sheetOn(canvas, set, scale), middle = (from + to) / 2;
  const art = (index: number, x: number, y: number, wide: number, high: number) => {
    const ready = picture?.(chapter.pictures[index]!.href);
    if (!ready) return;
    // Drawings without a ground of their own are black on nothing, so on dark paper they get one.
    if (paper.dark) { pen.globalAlpha = 0.8; pen.fillStyle = paper.ink; pen.fillRect(x, y, wide, high); }
    pen.drawImage(ready, x, y, wide, high);
    pen.globalAlpha = 1;
  };
  for (const line of sheet.lines) {
    const block = blockOf(chapter, line);
    if (block.kind === 'picture') art(block.picture!, from + line.x, line.y, line.wide!, line.high);
    else if (block.kind === 'rule') { pen.fillStyle = paper.quiet; pen.fillRect(from + line.x, line.y + line.high / 2, line.wide!, 1); }
    else if (line.first && block.marker) {
      const size = set.look.size * (block.scale ?? 1), before = size * 0.5;
      pen.fillStyle = paper.quiet; pen.font = fontOf(face, size); pen.textAlign = chapter.back ? 'left' : 'right';
      pen.fillText(block.marker, chapter.back ? to - line.x + before : from + line.x - before, line.y + (line.high + size * 0.66) / 2);
    }
  }
  pen.textAlign = 'left';
  const inks = [...spots(sheet, set, left)];
  if (found && found.chapter === sheet.chapter) {
    // Marked as with a pen: from the first word it touches to the last, on each line.
    pen.fillStyle = paper.mark;
    for (const line of sheet.lines) {
      const some = inks.filter((one) => one.line === line && all.to[one.word]! > found.at && all.from[one.word]! < found.at + found.length);
      if (!some.length) continue;
      const start = Math.min(...some.map(({ x }) => x)), end = Math.max(...some.map(({ x, wide }) => x + wide)), { size } = some[0]!, base = line.y + (line.high + size * 0.66) / 2;
      pen.beginPath(); pen.roundRect(start - 3, base - size * 0.92, end - start + 6, size * 1.24, 4); pen.fill();
    }
  }
  pen.fillStyle = paper.ink;
  let font = '';
  for (const { line, word, size, x, wide } of inks) {
    const style = all.styles[all.style[word]!]!, own = size * sizeOf(style), base = line.y + (line.high + size * 0.66) / 2 - (style.raise ?? 0) * size * (style.raise === 1 ? 0.36 : 0.14);
    if (style.picture !== undefined) { const { high } = inlineOf(chapter.pictures[style.picture]!); art(style.picture, x, base - size * Math.min(high, 0.8 + (high - 0.8) / 2), wide, high * size); continue; }
    const wanted = fontOf(face, own, style);
    if (wanted !== font) pen.font = font = wanted;
    pen.fillText(chapter.text.slice(all.from[word], all.to[word]), x, base);
    if (style.line) pen.fillRect(x, style.line === 'under' ? base + own * 0.12 : base - own * 0.28, wide, Math.max(1, own * 0.05));
  }
  pen.fillStyle = paper.quiet; pen.font = fontOf(face, 13); pen.textAlign = 'center';
  pen.fillText(String(number), middle, box.height - Math.min(box.bottom * 0.42, 40));
}

/** The words under a point on a page, by the index of what they lead to. */
export function linkAt(sheet: Sheet, set: Setting, left: boolean, x: number, y: number): string | undefined {
  const chapter = set.chapters[sheet.chapter]!, all = words(chapter);
  let best: string | undefined, near = set.look.size * 0.7;
  for (const one of spots(sheet, set, left)) {
    const { link } = all.styles[all.style[one.word]!]!;
    if (link === undefined) continue;
    // A number of a footnote is much smaller than a finger.
    const across = Math.max(one.x - x, 0, x - one.x - one.wide), down = Math.max(one.line.y - y, 0, y - one.line.y - one.line.high), far = Math.max(across, down);
    if (far < near) { near = far; best = chapter.links[link]; }
  }
  return best;
}

function broken(pen: Pen, text: string, wide: number) {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) { const next = line ? `${line} ${word}` : word; if (line && pen.measureText(next).width > wide) { lines.push(line); line = word; } else line = next; }
  return [...lines, line];
}
/** The colour a cover has most of at its edges, for the back of the book. */
export function edgeOf(art: Drawn): [number, number, number] {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 8;
  const pen = canvas.getContext('2d', { willReadFrequently: true })!;
  pen.drawImage(art, 0, 0, 8, 8);
  const { data } = pen.getImageData(0, 0, 8, 8), sum = [0, 0, 0];
  for (let i = 0; i < 64; i++) if (i % 8 === 0 || i % 8 === 7) for (let c = 0; c < 3; c++) sum[c]! += data[i * 4 + c]! / 16;
  return sum as [number, number, number];
}
// by hand: a calm dark cloth, for a book that has no cover
const CLOTH: [number, number, number] = [34, 58, 70];
const shade = ([r, g, b]: [number, number, number], by: number) => `rgb(${Math.round(r * by)} ${Math.round(g * by)} ${Math.round(b * by)})`;
/** The outside of the book: its cover at the front, or its name on cloth, and the colour of its edges at the back. */
export function jacket(canvas: HTMLCanvasElement, box: Box, scale: number, { art, title, by, face }: { art?: HTMLImageElement; title?: string; by?: string; face: Face }) {
  canvas.width = Math.round(box.width * scale); canvas.height = Math.round(box.height * scale);
  const pen = canvas.getContext('2d', { alpha: false })!, tone = art ? edgeOf(art) : CLOTH, cloth = pen.createLinearGradient(0, 0, 0, canvas.height);
  cloth.addColorStop(0, shade(tone, 1)); cloth.addColorStop(1, shade(tone, 0.6));
  pen.fillStyle = cloth; pen.fillRect(0, 0, canvas.width, canvas.height);
  if (title === undefined) return canvas;
  if (art) {
    const { naturalWidth: w, naturalHeight: h } = art, fill = Math.max(canvas.width / w, canvas.height / h), fit = Math.min(canvas.width / w, canvas.height / h);
    // Filled while that cuts off next to nothing. Else all of it is there, over itself, large and soft. by hand: a twelfth, and a tenth of the page
    const by = fill / fit < 1.09 ? fill : fit;
    if (by !== fill) {
      const soft = document.createElement('canvas'); soft.width = 12; soft.height = 18;
      const small = soft.getContext('2d')!, over = fill * 1.1;
      small.imageSmoothingQuality = 'high';
      small.drawImage(art, (canvas.width - w * over) / 2 / canvas.width * 12, (canvas.height - h * over) / 2 / canvas.height * 18, (w * over) / canvas.width * 12, (h * over) / canvas.height * 18);
      pen.imageSmoothingQuality = 'high'; pen.drawImage(soft, 0, 0, canvas.width, canvas.height);
      pen.fillStyle = 'rgb(0 0 0 / 0.25)'; pen.fillRect(0, 0, canvas.width, canvas.height);
    }
    pen.drawImage(art, (canvas.width - w * by) / 2, (canvas.height - h * by) / 2, w * by, h * by);
    return canvas;
  }
  pen.scale(scale, scale);
  const size = Math.min(56, box.width / 9), middle = box.width / 2;
  pen.textAlign = 'center'; pen.fillStyle = plainPaper.paper; pen.font = fontOf(face, size, { strong: true });
  const lines = broken(pen, title, box.width * 0.78).slice(0, 6);
  lines.forEach((line, i) => pen.fillText(line, middle, box.height * 0.3 + i * size * 1.15));
  if (by) { pen.font = fontOf(face, size * 0.42); pen.fillText(by, middle, box.height * 0.86, box.width * 0.8); }
  return canvas;
}
