import { between, clamp } from './noise';

/** So many picture points for each px, up to so many in all. */
const FINE = 2, MOST = 1100;

/**
 * Ice as it grows on a window: ferns that come in from the edges, each with arms, and those with barbs. It is painted once. Red says when
 * each part of it is there, 0 to 1, and how solid it is painted is how thick the ice is. Growing it is then only one number for the card.
 */
export function ferns(width: number, height: number) {
  const by = Math.min(FINE, MOST / Math.max(width, height)), canvas = document.createElement('canvas'), at = canvas.getContext('2d')!;
  canvas.width = Math.ceil(width * by); canvas.height = Math.ceil(height * by); at.scale(by, by); at.lineCap = 'round';
  const small = Math.min(width, height), reach = Math.min(150, 0.62 * small);
  const line = (when: number, thick: number, much: number) => { at.strokeStyle = `rgb(${Math.round(255 * clamp(when))} 0 0 / ${much})`; at.lineWidth = thick; };
  const fern = (x: number, y: number, turn: number, long: number, bend: number) => {
    const step = 3.4, many = Math.floor(long / step);
    let way = turn;
    const spine = Array.from({ length: many + 1 }, () => { const here = { x, y, way }; x += Math.cos(way) * step; y += Math.sin(way) * step; way += bend; return here; });
    spine.forEach((here, i) => {
      if (i === many) return;
      const s = i / many, left = 1 - s, when = (i * step) / reach;
      // The arms are longest a little way in, and lie closer to the tip.
      const arm = long * 0.27 * left ** 1.15 * Math.min(1, 0.3 + 2.4 * s) * between(0.35, 1.25);
      for (const side of [-1, 1]) {
        const a = here.way + side * (1.02 - 0.25 * s), dx = Math.cos(a), dy = Math.sin(a);
        line(when + (0.6 * arm) / reach, 0.75, 0.42); at.beginPath(); at.moveTo(here.x, here.y); at.lineTo(here.x + dx * arm, here.y + dy * arm);
        for (let t = 2.2; t < arm - 1; t += 2.6) for (const barb of [-1, 1]) { const b = a + barb * 0.95, far = Math.min(4.5, (arm - t) * 0.5); at.moveTo(here.x + dx * t, here.y + dy * t); at.lineTo(here.x + dx * t + Math.cos(b) * far, here.y + dy * t + Math.sin(b) * far); }
        at.stroke();
      }
      line(when, 0.7 + 1.1 * left, 0.95); at.beginPath(); at.moveTo(here.x, here.y); at.lineTo(spine[i + 1]!.x, spine[i + 1]!.y); at.stroke();
    });
  };
  const sides = [[0, 0, 1, 0, width], [width, 0, 0, 1, height], [width, height, -1, 0, width], [0, height, 0, -1, height]] as const;
  for (const [x, y, dx, dy, all] of sides) {
    const many = Math.max(2, Math.round(all / between(9, 12))), inwards = Math.atan2(dx, -dy);
    for (let i = 0; i < many; i++) {
      const t = (i + between(0.1, 0.9)) / many, near = Math.min(t, 1 - t) * all, corner = Math.max(0, 1 - near / (0.4 * small + 1));
      // From a corner they go further, and towards the middle.
      const lean = between(-0.75, 0.75) * (1 - corner) + (t < 0.5 ? -1 : 1) * 0.6 * corner;
      fern(x + dx * t * all, y + dy * t * all, inwards + lean, reach * (0.14 + 0.42 * Math.random() ** 1.8 + 0.5 * corner * Math.random()), between(-0.035, 0.035));
    }
  }
  return canvas;
}
