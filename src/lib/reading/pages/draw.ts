// Puts one page on a canvas, which is what the 3D book prints on its paper.
import type { Chapter, Found } from './book';
import { words, type Box, type Font, type Look, type Sheet } from './layout';

/** What the paper and the print look like. These are the book, not the app round it. */
export type Paper = { id: string; name: string; paper: string; ink: string; quiet: string; mark: string; edge: string; lines: [string, string] };
export const papers: [Paper, ...Paper[]] = [
  { id: 'paper', name: 'Paper', paper: '#f4eee0', ink: '#2a251e', quiet: '#8d8373', mark: '#f6cf6b', edge: '#ece7d9', lines: ['#d4cebf', '#e1dacb'] },
  { id: 'white', name: 'White', paper: '#fdfdfb', ink: '#1c1c1e', quiet: '#8a8a8e', mark: '#ffd968', edge: '#f1f1ee', lines: ['#d9d9d5', '#e6e6e2'] },
  { id: 'night', name: 'Night', paper: '#191817', ink: '#cdc6b8', quiet: '#7b756a', mark: '#7a5c17', edge: '#24221f', lines: ['#151412', '#2e2b27'] },
];
export type Face = { id: string; name: string; family: string; weight: number; strong: number };
export const faces: [Face, ...Face[]] = [
  { id: 'literata', name: 'Literata', family: 'Literata', weight: 400, strong: 700 },
  { id: 'source', name: 'Source Serif', family: 'Source Serif 4', weight: 400, strong: 700 },
  { id: 'inter', name: 'Inter', family: 'Inter', weight: 430, strong: 700 },
  { id: 'atkinson', name: 'Atkinson', family: 'Atkinson Hyperlegible', weight: 400, strong: 700 },
];
export const fontOf = (face: Face, size: number, strong = false) => `${strong ? face.strong : face.weight} ${size}px "${face.family}"`;

/** One entry of the printed contents, and where it stands on its page. */
export type Entry = { chapter: number; number: string; title: string; page: number; y: number; high: number };
export type Print =
  | { kind: 'blank' }
  | { kind: 'half' }
  | { kind: 'contents'; first: boolean; entries: Entry[] }
  | { kind: 'text'; sheet: Sheet; number: number };

type Pen = CanvasRenderingContext2D;
export type Setting = { box: Box; look: Look; face: Face; font: Font; paper: Paper; chapters: Chapter[] };

/** A left page has its wide margin on the left. */
const edges = (box: Box, left: boolean) => ({ from: left ? box.outer : box.inner, to: box.width - (left ? box.inner : box.outer) });

/** Breaks a few words by hand, for a title. */
function broken(pen: Pen, text: string, wide: number) {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) { const next = line ? `${line} ${word}` : word; if (line && pen.measureText(next).width > wide) { lines.push(line); line = word; } else line = next; }
  return [...lines, line];
}

export function draw(canvas: HTMLCanvasElement, print: Print, set: Setting, { scale, left = false, saved = false, found }: { scale: number; left?: boolean; /** The ribbon lies on it. */ saved?: boolean; found?: Found }) {
  const { box, look, face, paper, chapters } = set, { from, to } = edges(box, left);
  canvas.width = Math.round(box.width * scale); canvas.height = Math.round(box.height * scale);
  const pen = canvas.getContext('2d', { alpha: false })!;
  pen.scale(scale, scale);
  pen.fillStyle = paper.paper;
  pen.fillRect(0, 0, box.width, box.height);
  pen.textBaseline = 'alphabetic';
  if (print.kind === 'half') {
    const middle = box.width / 2, size = Math.min(64, box.width / 7);
    pen.textAlign = 'center';
    pen.fillStyle = paper.ink; pen.font = fontOf(face, size, true); pen.fillText('Moby-Dick', middle, box.height * 0.36);
    pen.font = fontOf(face, size * 0.36); pen.fillText('or, The Whale', middle, box.height * 0.36 + size * 0.8);
    pen.fillStyle = paper.quiet; pen.fillText('Herman Melville', middle, box.height * 0.82);
  } else if (print.kind === 'contents') {
    if (print.first) { pen.fillStyle = paper.ink; pen.font = fontOf(face, look.size * 1.7, true); pen.fillText('Contents', from, box.top + look.size * 1.7); }
    for (const one of print.entries) {
      const base = one.y + one.high * 0.68, size = Math.min(17, one.high * 0.58);
      pen.font = fontOf(face, size);
      pen.fillStyle = paper.quiet; pen.textAlign = 'left'; pen.fillText(one.number === one.title ? '' : one.number, from, base);
      pen.textAlign = 'right'; pen.fillText(String(one.page), to, base);
      const room = to - from - size * 5;
      let title = one.title;
      pen.textAlign = 'left'; pen.fillStyle = paper.ink;
      while (title.length > 8 && pen.measureText(title).width > room) title = `${title.slice(0, -2).trimEnd()}…`;
      pen.fillText(title, from + size * 2.2, base);
    }
  } else if (print.kind === 'text') {
    const { sheet, number } = print, chapter = chapters[sheet.chapter]!, all = words(chapter), widths = set.font.of(chapter, all);
    const high = look.size * look.line, space = set.font.space * look.size, middle = (from + to) / 2;
    if (sheet.opens) {
      const size = look.size * 1.7, plain = chapter.number === chapter.title;
      pen.textAlign = 'center';
      pen.fillStyle = paper.ink; pen.font = fontOf(face, size, true);
      const lines = broken(pen, chapter.title, to - from), foot = box.height * 0.3 - high * 0.2;
      lines.forEach((line, i) => pen.fillText(line, middle, foot - (lines.length - 1 - i) * size * 1.15));
      if (!plain) { pen.fillStyle = paper.quiet; pen.font = fontOf(face, look.size); pen.fillText(chapter.number, middle, foot - lines.length * size * 1.15 - look.size * 0.3); }
    }
    pen.textAlign = 'left';
    const font = fontOf(face, look.size);
    for (const line of sheet.lines) {
      const base = line.y + (high + look.size * 0.66) / 2, spots: number[] = [];
      let x = from + line.x;
      for (let i = line.from; i < line.to; i++) { if (i > line.from && all.gap[i]) x += space + line.more; spots.push(x); x += widths[i]! * look.size; }
      if (found && found.chapter === sheet.chapter) {
        // Marked as with a pen: from the first word it touches to the last, on this line.
        let start: number | undefined, end = 0;
        for (let i = line.from; i < line.to; i++) if (all.to[i]! > found.at && all.from[i]! < found.at + found.length) { start ??= spots[i - line.from]!; end = spots[i - line.from]! + widths[i]! * look.size; }
        if (start !== undefined) { pen.fillStyle = paper.mark; pen.beginPath(); pen.roundRect(start - 3, base - look.size * 0.92, end - start + 6, look.size * 1.24, 4); pen.fill(); }
      }
      pen.fillStyle = paper.ink; pen.font = font;
      for (let i = line.from; i < line.to; i++) pen.fillText(chapter.text.slice(all.from[i], all.to[i]), spots[i - line.from]!, base);
    }
    pen.fillStyle = paper.quiet; pen.font = fontOf(face, 13); pen.textAlign = 'center';
    pen.fillText(String(number), middle, box.height - Math.min(box.bottom * 0.42, 40));
  }
  if (saved) {
    const wide = 16, x = to - wide - 6, long = box.height * 0.1;
    pen.fillStyle = '#b3302a'; pen.beginPath(); pen.moveTo(x, 0); pen.lineTo(x + wide, 0); pen.lineTo(x + wide, long); pen.lineTo(x + wide / 2, long - 9); pen.lineTo(x, long); pen.fill();
  }
}

/** The back of the cover, in the colours of its picture. */
export function backing(canvas: HTMLCanvasElement, box: Box) {
  canvas.width = box.width; canvas.height = box.height;
  const pen = canvas.getContext('2d')!, sea = pen.createLinearGradient(0, 0, 0, box.height);
  sea.addColorStop(0, '#14505c'); sea.addColorStop(1, '#061c26');
  pen.fillStyle = sea; pen.fillRect(0, 0, box.width, box.height);
  return canvas;
}
