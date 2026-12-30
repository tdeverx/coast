/** What flies about, each on a layer of its own. Red is how light it is there, green how far it has turned, and what is left out is not there. */
export const SPECIES = { beech: 0, oak: 1, maple: 2, willow: 3, square: 4, round: 5, star: 6 } as const;
export const SIDE = 128;
type At = CanvasRenderingContext2D;

const both = (half: [number, number][]) => [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [x, -y] as [number, number])];
/** An outline by how wide it is along the way from the stem to the tip. */
const along = (wide: (t: number) => number, many = 90) => both(Array.from({ length: many + 1 }, (_, i) => { const t = 1 - i / many; return [-0.72 + 1.66 * t, wide(t)] as [number, number]; }));
const maple = both([[0.98, 0], [0.7, 0.1], [0.74, 0.25], [0.46, 0.17], [0.3, 0.2], [0.42, 0.42], [0.64, 0.5], [0.5, 0.56], [0.5, 0.76], [0.28, 0.62], [0.04, 0.44], [-0.02, 0.5], [0.0, 0.76], [-0.16, 0.66], [-0.32, 0.76], [-0.36, 0.52], [-0.5, 0.42], [-0.4, 0.26], [-0.44, 0.1], [-0.54, 0]]);

function leaf(at: At, outline: [number, number][], veins: () => void) {
  at.beginPath(); outline.forEach(([x, y], i) => (i ? at.lineTo(x, y) : at.moveTo(x, y))); at.closePath();
  at.save(); at.clip();
  // Turned most at the rim and the tip, as they do.
  const fill = at.createRadialGradient(-0.25, 0, 0.05, -0.1, 0, 1.05);
  fill.addColorStop(0, 'rgb(196 20 0)'); fill.addColorStop(0.55, 'rgb(170 90 0)'); fill.addColorStop(1, 'rgb(110 235 0)');
  at.fillStyle = fill; at.fillRect(-1, -1, 2, 2);
  for (let i = 0; i < 70; i++) { at.fillStyle = `rgb(${Math.random() < 0.5 ? '60 220' : '230 40'} 0 / ${0.05 + 0.12 * Math.random()})`; at.beginPath(); at.arc(2 * Math.random() - 1, 1.6 * Math.random() - 0.8, 0.02 + 0.1 * Math.random() ** 2, 0, 6.3); at.fill(); }
  at.strokeStyle = 'rgb(240 30 0 / .85)'; at.lineCap = 'round'; veins();
  at.restore();
  at.strokeStyle = 'rgb(90 200 0)'; at.lineWidth = 0.045; at.beginPath(); at.moveTo(-0.98, 0.07); at.quadraticCurveTo(-0.75, 0.0, -0.4, 0); at.stroke();
}
const ribs = (at: At, from: number, to: number, many: number, slant: number, reach: number) => {
  at.lineWidth = 0.035; at.beginPath(); at.moveTo(-0.9, 0); at.lineTo(0.92, 0); at.stroke();
  at.lineWidth = 0.016; at.beginPath();
  for (let i = 0; i < many; i++) { const x = from + ((to - from) * i) / (many - 1); for (const side of [-1, 1]) { at.moveTo(x, 0); at.quadraticCurveTo(x + slant * 0.5, side * reach * 0.6, x + slant, side * reach); } }
  at.stroke();
};
const draws: ((at: At) => void)[] = [
  (at) => leaf(at, along((t) => 0.56 * Math.sin(Math.PI * t ** 0.85) ** 0.85 * (1 - 0.35 * t) * (1 + 0.07 * ((t * 17) % 1))), () => ribs(at, -0.6, 0.62, 9, 0.24, 0.5)),
  (at) => leaf(at, along((t) => 0.58 * Math.sin(Math.PI * t ** 1.25) ** 0.6 * (0.74 + 0.26 * Math.cos(2 * Math.PI * (4.2 * t + 0.35)))), () => ribs(at, -0.5, 0.55, 5, 0.22, 0.5)),
  (at) => leaf(at, maple, () => { at.lineWidth = 0.026; at.beginPath(); for (const [x, y] of [[0.94, 0], [0.58, 0.52], [0.58, -0.52], [-0.08, 0.72], [-0.08, -0.72], [0.45, 0.72], [0.45, -0.72]] as const) { at.moveTo(-0.5, 0); at.lineTo(x, y); } at.stroke(); }),
  (at) => leaf(at, along((t) => 0.25 * Math.sin(Math.PI * t ** 0.8) ** 0.9), () => ribs(at, -0.6, 0.7, 12, 0.2, 0.2)),
  (at) => { at.fillStyle = 'rgb(200 0 0)'; at.beginPath(); at.roundRect(-0.94, -0.94, 1.88, 1.88, 0.05); at.fill(); },
  (at) => { at.fillStyle = 'rgb(200 0 0)'; at.beginPath(); at.arc(0, 0, 0.94, 0, 6.3); at.fill(); },
  (at) => { at.fillStyle = 'rgb(200 0 0)'; at.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.42 : 0.96, a = (i * Math.PI) / 5; at.lineTo(r * Math.cos(a), r * Math.sin(a)); } at.fill(); },
];

/** All of them on the card, smaller and smaller, so one that is out of focus takes a smaller one. */
export function species(gl: WebGL2RenderingContext) {
  const picture = gl.createTexture()!, canvas = document.createElement('canvas'), at = canvas.getContext('2d', { willReadFrequently: true })!;
  canvas.width = canvas.height = SIDE;
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, picture); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 8, gl.RGBA8, SIDE, SIDE, draws.length);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  draws.forEach((draw, i) => { at.setTransform(1, 0, 0, 1, 0, 0); at.clearRect(0, 0, SIDE, SIDE); at.setTransform(SIDE / 2, 0, 0, SIDE / 2, SIDE / 2, SIDE / 2); draw(at); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, SIDE, SIDE, 1, gl.RGBA, gl.UNSIGNED_BYTE, canvas); });
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return picture;
}
