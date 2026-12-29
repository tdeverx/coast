import type { Lies } from '../materials/roam';

/** The colours it can have. Each is a token, so nothing on it is a colour of its own. */
export const patternColours = ['info', 'success', 'warning', 'danger', 'ink'] as const;
export const patterns = ['dots', 'grid', 'stripes', 'diagonal', 'waves', 'checks'] as const;
export const washes = ['round', 'diagonal', 'across', 'none'] as const;
export type Pattern = {
  colour: (typeof patternColours)[number];
  marks: (typeof patterns)[number];
  /** Where the light in it comes from. */
  wash: (typeof washes)[number];
  /** From one mark to the next, in px. */
  apart: number;
};
export const startPattern: Pattern = { colour: 'info', marks: 'dots', wash: 'round', apart: 24 };

/** One tile of it, 1 by 1, that goes on into the next without a seam. */
function mark(ink: CanvasRenderingContext2D, marks: Pattern['marks']) {
  ink.lineWidth = 0.055;
  if (marks === 'dots') { ink.arc(0.5, 0.5, 0.095, 0, Math.PI * 2); ink.fill(); }
  else if (marks === 'grid') { ink.fillRect(0.47, 0, 0.06, 1); ink.fillRect(0, 0.47, 1, 0.06); }
  else if (marks === 'stripes') ink.fillRect(0.84, 0, 0.16, 1);
  else if (marks === 'checks') { ink.fillRect(0, 0, 0.5, 0.5); ink.fillRect(0.5, 0.5, 0.5, 0.5); }
  else if (marks === 'diagonal') {
    for (const from of [-1, 0, 1]) { ink.moveTo(from, 0); ink.lineTo(from + 1, 1); }
    ink.lineWidth = 0.1;
    ink.stroke();
  } else {
    for (const from of [-1, 0, 1]) { ink.moveTo(from, 0.5); ink.bezierCurveTo(from + 0.38, -0.22, from + 0.62, 1.22, from + 1, 0.5); }
    ink.stroke();
  }
}

/** Something to look at glass on: light from one side, and marks that show how it bends and blurs. As on Coast's own UI reference. On a canvas that moves the marks go along with `lies`, and the light stays. */
export function paint(canvas: HTMLCanvasElement, { colour, marks, wash, apart }: Pattern, lies: Lies = { x: 0, y: 0, zoom: 1 }) {
  const wide = canvas.clientWidth, high = canvas.clientHeight, on = canvas.getContext('2d', { alpha: false });
  if (!on || !wide || !high) return;
  const dense = Math.min(devicePixelRatio || 1, 2), css = getComputedStyle(canvas), token = (name: string) => css.getPropertyValue(`--${name}`).trim();
  const width = Math.round(wide * dense), height = Math.round(high * dense);
  if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
  on.setTransform(dense, 0, 0, dense, 0, 0);
  on.globalAlpha = 1;
  on.fillStyle = token('canvas');
  on.fillRect(0, 0, wide, high);

  const light = (share: number) => `color-mix(in srgb, color-mix(in srgb, ${token(colour)} 55%, ${token('ink')}) ${share}%, ${token('canvas')})`;
  if (wash === 'none') on.fillStyle = light(20);
  else {
    const x = wide * 0.32, y = high * 0.35;
    const across = wash === 'round' ? on.createRadialGradient(x, y, 0, x, y, Math.max(wide, high) * 0.8) : on.createLinearGradient(0, 0, wide, wash === 'diagonal' ? high : 0);
    if (wash === 'round') across.addColorStop(0, light(45));
    else { across.addColorStop(0, light(10)); across.addColorStop(0.52, light(45)); }
    across.addColorStop(1, light(15));
    on.fillStyle = across;
  }
  on.fillRect(0, 0, wide, high);

  // Far off there are fewer marks, or they would run into each other. by hand: the nearest they still read as a pattern
  let step = apart * lies.zoom;
  while (step < 12) step *= 2;
  const tile = document.createElement('canvas'), side = Math.max(1, Math.round(dense * step)), ink = tile.getContext('2d')!;
  tile.width = tile.height = side;
  ink.scale(side, side);
  ink.fillStyle = ink.strokeStyle = token('ink');
  mark(ink, marks);
  const again = on.createPattern(tile, 'repeat')!;
  again.setTransform(new DOMMatrix().translate(lies.x % step, lies.y % step).scale(step / side));
  on.fillStyle = again;
  on.globalAlpha = marks === 'checks' ? 0.13 : 0.26;
  on.fillRect(0, 0, wide, high);
}
