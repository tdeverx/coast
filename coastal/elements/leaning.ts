// A wall of posters that leans: where each one stands, and the drawing of it. The glass sets straight whatever leans in the page, so the wall is one drawn picture.
export type Spot = { x: number; y: number; width: number; height: number; of: number };

/** by hand: how far it leans, in turns, and how much larger than what it stands in it is, to fill the corners */
export const LEAN = 0.03, OUT = { across: 0.1, down: 0.3 };
/** by hand: as many as fill the corners too, each as `--shape-poster` */
const COLUMNS = 3, ROWS = 4, POSTER = 2 / 3;

/** Before it leans, seen from its middle. `open` slides the columns past each other, from 0 to 1. Two posters are above each other before they come again. */
export function spotsOf(width: number, height: number, gap: number, many: number, open = 0): Spot[] {
  const wide = (width + 2 * OUT.across * height - (COLUMNS - 1) * gap) / COLUMNS, high = wide / POSTER, left = -width / 2 - OUT.across * height, top = -height / 2 - OUT.down * height;
  return Array.from({ length: many ? COLUMNS * ROWS : 0 }, (_, i) => {
    const column = Math.floor(i / ROWS), row = i % ROWS, slides = column % 2 ? -0.42 + open * 0.14 : -0.2 - open * 0.14; // by hand: how far
    return { x: left + column * (wide + gap), y: top + slides * height + row * (high + gap), width: wide, height: high, of: (column * 2 + row) % many };
  });
}

/** The one corner, as `tokens/corners.css` has it, for what is drawn. */
export function cornered(pen: CanvasRenderingContext2D, { x, y, width, height }: Omit<Spot, 'of'>, corner: number) {
  // by hand: the numbers of `tokens/corners.css`, and points enough for a smooth line
  const ease = Math.min(0.8125, Math.max(0, Math.min(width, height) / (2 * corner) - 1)), far = corner * (1 + ease), bend = Math.log(2) / -Math.log(1 - 0.292893 / (1 + ease)), STEPS = 12;
  pen.beginPath();
  for (const [cx, cy, sx, sy] of [[x + width - far, y + far, 1, -1], [x + width - far, y + height - far, 1, 1], [x + far, y + height - far, -1, 1], [x + far, y + far, -1, -1]] as const) for (let i = 0; i <= STEPS; i++) {
    // Every other corner is walked the other way round, so the line goes on from one to the next.
    const turn = (i / STEPS) * (Math.PI / 2), [a, b] = sx * sy < 0 ? [Math.sin(turn), Math.cos(turn)] : [Math.cos(turn), Math.sin(turn)];
    pen.lineTo(cx + sx * far * a ** (2 / bend), cy + sy * far * b ** (2 / bend));
  }
  pen.closePath();
}

export function drawWall(canvas: HTMLCanvasElement, pictures: (HTMLImageElement | undefined)[], look: { gap: number; corner: number; sharp: number }, open: number) {
  const pen = canvas.getContext('2d'), { clientWidth: width, clientHeight: height } = canvas;
  if (!pen || !width || !height) return;
  const w = Math.round(width * look.sharp), h = Math.round(height * look.sharp);
  if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.clearRect(0, 0, w, h);
  pen.scale(w / width, h / height); pen.translate(width / 2, height / 2); pen.rotate(LEAN * 2 * Math.PI);
  pen.imageSmoothingQuality = 'high';
  for (const { of, ...spot } of spotsOf(width, height, look.gap, pictures.length, open)) {
    const picture = pictures[of];
    if (!picture) continue;
    pen.save();
    cornered(pen, spot, look.corner); pen.clip();
    const { naturalWidth: from, naturalHeight: high } = picture, fills = Math.max(spot.width / from, spot.height / high), cut = { width: spot.width / fills, height: spot.height / fills };
    pen.drawImage(picture, (from - cut.width) / 2, (high - cut.height) / 2, cut.width, cut.height, spot.x, spot.y, spot.width, spot.height);
    pen.restore();
  }
}
