/** Bottles, glasses and the big jar a beer stands in. The label is drawn from what went in: its colours, its shapes, its name and when it was made. */
import anton from '../letters/anton.woff2?url';
import fraunces from '../letters/fraunces.woff2?url';
import limelight from '../letters/limelight.woff2?url';
import yeseva from '../letters/yeseva-one.woff2?url';
import * as THREE from 'three';
import { chance, juiceOf, lightOf, type BeerKind, type Made } from '../rules';
import type { Form, Ingredient } from '../ingredients';
import { canvasOf, css, finer, glass, lathe, liquid, mix, rounded, soft, textureOf, wood, type Point } from './make';
import { fruit } from './fruit';

const TAU = Math.PI * 2;
type Shape = { line: [number, number, number?][]; wide: number; from: number; to: number; high: number; mouth: number; cap: 'crown' | 'cork' | 'swing' };
const shapes: Record<BeerKind, Shape> = {
  stout: { line: [[0, 0], [0.25, 0, 0.035], [0.25, 0.62, 0.13], [0.088, 0.86, 0.12], [0.082, 1.06]], wide: 0.25, from: 0.1, to: 0.56, high: 1.06, mouth: 0.082, cap: 'crown' },
  red: { line: [[0, 0], [0.225, 0, 0.03], [0.225, 0.7, 0.16], [0.08, 0.98, 0.16], [0.074, 1.24]], wide: 0.225, from: 0.12, to: 0.62, high: 1.24, mouth: 0.074, cap: 'crown' },
  pale: { line: [[0, 0], [0.235, 0, 0.03], [0.235, 0.58, 0.2], [0.078, 1.02, 0.3], [0.074, 1.24]], wide: 0.235, from: 0.09, to: 0.5, high: 1.24, mouth: 0.074, cap: 'swing' },
  sour: { line: [[0, 0], [0.26, 0, 0.045], [0.26, 0.52, 0.24], [0.088, 1.0, 0.34], [0.078, 1.2]], wide: 0.26, from: 0.07, to: 0.44, high: 1.2, mouth: 0.078, cap: 'cork' },
  wheat: { line: [[0, 0], [0.235, 0, 0.035], [0.24, 0.66, 0.1], [0.15, 0.82, 0.12], [0.082, 1.0, 0.12], [0.078, 1.2]], wide: 0.238, from: 0.1, to: 0.6, high: 1.2, mouth: 0.078, cap: 'crown' },
};
const glassOf: Record<BeerKind, string> = { stout: '#6b2f0c', red: '#7a3a10', pale: '#dff2e8', sour: '#2f6a3a', wheat: '#8a4a14' };

/* The label. Nothing on it is a picture: every shape is drawn by the kind of thing it is. */
type Pen = CanvasRenderingContext2D;
const path = (on: Pen, draw: () => void) => { on.beginPath(); draw(); on.closePath(); on.fill(); };
/** One of it, flat, about 1 high. */
const signs: Record<Form, (on: Pen, one: string, two: string) => void> = {
  berry(on, one, two) { on.strokeStyle = two; on.lineWidth = 0.05; on.beginPath(); on.moveTo(-0.22, 0.1); on.quadraticCurveTo(-0.15, -0.3, 0.05, -0.5); on.quadraticCurveTo(0.2, -0.3, 0.24, 0.12); on.stroke(); on.fillStyle = one; path(on, () => on.arc(-0.23, 0.26, 0.23, 0, TAU)); path(on, () => on.arc(0.25, 0.24, 0.22, 0, TAU)); on.fillStyle = 'rgba(255,255,255,.55)'; path(on, () => on.ellipse(-0.3, 0.17, 0.07, 0.045, -0.7, 0, TAU)); path(on, () => on.ellipse(0.18, 0.15, 0.07, 0.045, -0.7, 0, TAU)); },
  bramble(on, one, two) { on.fillStyle = one; for (let r = 0; r < 5; r++) for (let i = 0; i < 5 - Math.abs(r - 1.4) * 0.9; i++) { const many = 5 - Math.abs(r - 1.4) * 0.9; path(on, () => on.arc((i - (Math.ceil(many) - 1) / 2) * 0.17, -0.18 + r * 0.155, 0.095, 0, TAU)); } on.fillStyle = two; for (let i = -2; i < 3; i++) path(on, () => { on.moveTo(0, -0.22); on.quadraticCurveTo(i * 0.12 - 0.05, -0.36, i * 0.17, -0.44 + Math.abs(i) * 0.09); on.quadraticCurveTo(i * 0.12 + 0.06, -0.3, 0, -0.22); }); },
  leaf(on, one, two) { for (const [turn, size] of [[-0.75, 0.8], [0.75, 0.8], [0, 1]] as const) { on.save(); on.translate(0, 0.45); on.rotate(turn); on.scale(size, size); on.fillStyle = one; path(on, () => { on.moveTo(0, 0); on.bezierCurveTo(-0.3, -0.3, -0.2, -0.75, 0, -0.95); on.bezierCurveTo(0.2, -0.75, 0.3, -0.3, 0, 0); }); on.strokeStyle = two; on.lineWidth = 0.022; on.beginPath(); on.moveTo(0, 0); on.lineTo(0, -0.85); for (let i = 1; i < 5; i++) { on.moveTo(0, -i * 0.17); on.lineTo(0.13, -i * 0.17 - 0.1); on.moveTo(0, -i * 0.17); on.lineTo(-0.13, -i * 0.17 - 0.1); } on.stroke(); on.restore(); } },
  rose(on, one, two) { for (let ring = 0; ring < 4; ring++) { on.fillStyle = ring % 2 ? two : one; const many = 6 - ring, r = 0.33 - ring * 0.095; for (let i = 0; i < many; i++) { const a = i / many * TAU + ring * 0.5; path(on, () => on.arc(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, r * 0.62, 0, TAU)); } } on.fillStyle = one; path(on, () => on.arc(0, 0, 0.05, 0, TAU)); },
  blossom(on, one, two) { on.fillStyle = one; for (let i = 0; i < 5; i++) { on.save(); on.rotate(i / 5 * TAU); path(on, () => { on.moveTo(0, 0); on.bezierCurveTo(-0.3, -0.2, -0.22, -0.52, 0, -0.44); on.bezierCurveTo(0.22, -0.52, 0.3, -0.2, 0, 0); }); on.restore(); } on.fillStyle = two; path(on, () => on.arc(0, 0, 0.1, 0, TAU)); },
  citrus(on, one, two) { on.fillStyle = one; path(on, () => on.arc(0, 0, 0.46, 0, TAU)); on.fillStyle = two; path(on, () => on.arc(0, 0, 0.4, 0, TAU)); on.fillStyle = one; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; path(on, () => { on.moveTo(Math.cos(a) * 0.05, Math.sin(a) * 0.05); on.arc(0, 0, 0.36, a - 0.29, a + 0.29); }); } },
  stick(on, one, two) { for (const turn of [-0.35, 0.35]) { on.save(); on.rotate(turn); on.fillStyle = one; on.beginPath(); on.roundRect(-0.085, -0.5, 0.17, 1, 0.05); on.fill(); on.fillStyle = two; on.beginPath(); on.roundRect(-0.02, -0.47, 0.035, 0.94, 0.015); on.fill(); on.restore(); } },
  anise(on, one, two) { for (let i = 0; i < 8; i++) { on.save(); on.rotate(i / 8 * TAU); on.fillStyle = one; path(on, () => { on.moveTo(0, 0); on.bezierCurveTo(-0.17, -0.2, -0.09, -0.4, 0, -0.5); on.bezierCurveTo(0.09, -0.4, 0.17, -0.2, 0, 0); }); on.fillStyle = two; path(on, () => on.ellipse(0, -0.25, 0.035, 0.085, 0, 0, TAU)); on.restore(); } },
  bean(on, one, two) { for (const [x, y, turn] of [[-0.2, -0.16, 0.5], [0.2, -0.05, -0.4], [-0.06, 0.26, 1.1]] as const) { on.save(); on.translate(x, y); on.rotate(turn); on.fillStyle = one; path(on, () => on.ellipse(0, 0, 0.17, 0.24, 0, 0, TAU)); on.strokeStyle = two; on.lineWidth = 0.035; on.beginPath(); on.moveTo(0, -0.22); on.bezierCurveTo(0.09, -0.08, -0.09, 0.08, 0, 0.22); on.stroke(); on.restore(); } },
  chilli(on, one, two) { on.fillStyle = one; path(on, () => { on.moveTo(-0.16, -0.3); on.bezierCurveTo(-0.2, 0.15, 0.02, 0.42, 0.34, 0.46); on.bezierCurveTo(0.12, 0.28, 0.14, 0, 0.12, -0.3); }); on.fillStyle = two; path(on, () => { on.moveTo(-0.18, -0.26); on.quadraticCurveTo(-0.02, -0.42, 0.14, -0.26); on.quadraticCurveTo(-0.02, -0.32, -0.18, -0.26); }); on.strokeStyle = two; on.lineWidth = 0.05; on.beginPath(); on.moveTo(-0.02, -0.33); on.quadraticCurveTo(-0.02, -0.45, 0.08, -0.52); on.stroke(); },
  crystal(on, one, two) { for (const [x, y, s, turn] of [[-0.14, 0.12, 0.34, 0.3], [0.2, 0.18, 0.27, -0.2], [0.02, -0.22, 0.3, 0.7]] as const) { on.save(); on.translate(x, y); on.rotate(turn); on.fillStyle = one; on.fillRect(-s / 2, -s / 2, s, s); on.fillStyle = two; path(on, () => { on.moveTo(-s / 2, -s / 2); on.lineTo(s / 2, -s / 2); on.lineTo(-s / 2, s / 2); }); on.restore(); } },
  comb(on, one, two) { for (const [x, y] of [[0, 0], [0.31, 0], [-0.31, 0], [0.155, 0.27], [-0.155, 0.27], [0.155, -0.27], [-0.155, -0.27]] as const) { on.fillStyle = (x + y) % 0.31 ? one : two; path(on, () => { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + Math.PI / 6; on.lineTo(x + Math.cos(a) * 0.158, y + Math.sin(a) * 0.158); } }); } },
  pearl(on, one, two) { for (const [x, y, r] of [[0, 0.08, 0.27], [-0.32, 0.22, 0.13], [0.33, -0.05, 0.15], [0.12, -0.34, 0.1]] as const) { on.fillStyle = one; path(on, () => on.arc(x, y, r, 0, TAU)); on.fillStyle = two; path(on, () => { on.arc(x, y, r * 0.8, 0.6, 2.6); on.arc(x - r * 0.05, y - r * 0.1, r * 0.7, 2.5, 0.7, true); }); } },
  nut(on, one, two) { on.fillStyle = one; path(on, () => { on.moveTo(-0.33, 0); on.bezierCurveTo(-0.35, 0.3, -0.12, 0.42, 0, 0.5); on.bezierCurveTo(0.12, 0.42, 0.35, 0.3, 0.33, 0); }); on.fillStyle = two; path(on, () => { on.moveTo(-0.38, 0.03); on.bezierCurveTo(-0.38, -0.42, 0.38, -0.42, 0.38, 0.03); on.quadraticCurveTo(0, -0.12, -0.38, 0.03); }); },
  thread(on, one, two) { for (let i = -4; i < 5; i++) { on.strokeStyle = i % 2 ? one : two; on.lineCap = 'round'; on.lineWidth = 0.045; on.beginPath(); on.moveTo(0, 0.45); on.bezierCurveTo(i * 0.03, 0.1, i * 0.12, 0.1, i * 0.1, -0.4 + Math.abs(i) * 0.06); on.stroke(); } },
};
const files: Record<string, string> = { Fraunces: fraunces, Anton: anton, Limelight: limelight, 'Yeseva One': yeseva }, faces = Object.keys(files);
/** The letters of the labels have to be there before one is drawn. */
export const letters = () => Promise.all(faces.map(async (name) => { document.fonts.add(await new FontFace(name, `url(${files[name]})`).load()); }));

function label(made: Made, wide: number, high: number) {
  const W = 1536, H = Math.round(W * high / wide), front = W / 2, next = chance(made.id), [body, second, ...nights] = made.parts.map(({ what }) => what), last = (nights.at(-1) ?? second)!;
  const face = faces[Math.floor(next() * faces.length)]!, way = Math.floor(next() * 4), S = Math.min(H, W * 0.42);
  const strong = (one: Ingredient) => mix(one.juice, one.colour, 0.6), dark = lightOf(css(strong(last))) < 0.32;
  const ground = way === 1 ? mix(strong(last), '#0d0b10', dark ? 0.35 : 0.72) : way === 2 ? strong(last) : mix('#f7efdf', strong(second!), 0.1), light = lightOf(css(ground)) > 0.5;
  const ink = light ? mix('#17121a', strong(body!), 0.12) : new THREE.Color('#fbf3e2'), bright = light ? mix(strong(last), '#000', lightOf(css(strong(last))) > 0.6 ? 0.25 : 0) : mix(strong(last), '#fff', 0.35), other = light ? strong(second!) : mix(strong(second!), '#fff', 0.2);
  const { canvas, on } = canvasOf(W, H), foil = canvasOf(W, H); foil.on.fillStyle = '#000'; foil.on.fillRect(0, 0, W, H);
  on.fillStyle = css(ground); on.fillRect(0, 0, W, H);
  /** Draws it twice: once in colour, once where it is gold. */
  const gold = (draw: (pen: Pen) => void) => { on.save(); on.fillStyle = on.strokeStyle = '#e2b155'; draw(on); on.restore(); foil.on.save(); foil.on.fillStyle = foil.on.strokeStyle = '#fff'; draw(foil.on); foil.on.restore(); };
  const sign = (one: Ingredient, x: number, y: number, size: number, turn = 0, colours?: [string, string]) => { on.save(); on.translate(x, y); on.rotate(turn); on.scale(size, size); const a = mix(one.colour, light ? '#000' : '#fff', light ? (lightOf(one.colour) > 0.75 ? 0.3 : 0.02) : lightOf(one.colour) < 0.25 ? 0.4 : 0.05), b = mix(one.second, light ? '#000' : '#fff', 0.08); signs[one.form](on, colours?.[0] ?? css(a), colours?.[1] ?? css(b)); on.restore(); };
  const all = [body!, second!, ...nights];
  const say = (text: string, y: number, size: number, most: number, weight = '', family = face) => { on.textAlign = 'center'; on.textBaseline = 'middle'; let at = size; do { on.font = `${weight} ${at}px "${family}", serif`; at *= 0.96; } while (on.measureText(text).width > most && at > 12); on.fillText(text, front, y); return at; };
  const lines = made.name.length > 11 && made.name.includes(' ') ? split(made.name) : [made.name], small = `${made.what[0]!.toUpperCase()}${made.what.slice(1)}`, when = `Night ${made.night}, ${made.stood ? `${made.stood} ${made.stood === 1 ? 'night' : 'nights'} in the jar` : 'straight from the jar'}`;
  const name = (y: number, size: number, most: number) => { const weight = face === 'Fraunces' ? '900' : ''; lines.forEach((one, i) => say(one, y + (i - (lines.length - 1) / 2) * size * 0.98, size, most, weight)); };
  if (way === 0) { // A sun of what went in, over the name.
    on.save(); on.beginPath(); on.rect(0, 0, W, H * 0.56); on.clip(); on.translate(front, H * 0.56); for (let i = 0; i < 28; i++) { on.fillStyle = css(i % 2 ? mix(ground, bright, 0.45) : mix(ground, bright, 0.18)); on.beginPath(); on.moveTo(0, 0); on.arc(0, 0, W, Math.PI + i / 28 * Math.PI, Math.PI + (i + 1) / 28 * Math.PI); on.fill(); } on.restore();
    on.fillStyle = css(bright); on.beginPath(); on.arc(front, H * 0.56, S * 0.36, Math.PI, TAU); on.fill(); sign(last, front, H * 0.38, S * 0.36, 0);
    all.slice(0, 5).forEach((one, i, { length }) => { if (length > 1) for (const side of [-1, 1]) sign(one, front + side * S * (0.58 + (i % 2) * 0.24), H * (0.2 + (i >> 1) * 0.16 + (i % 2) * 0.05), S * 0.19, side * 0.3); });
    gold((pen) => { pen.fillRect(0, H * 0.56, W, H * 0.012); pen.fillRect(0, H * 0.955, W, H * 0.012); }); on.fillStyle = css(ink); name(H * 0.72, S * (lines.length > 1 ? 0.155 : 0.23), S * 1.12); on.fillStyle = css(ink); say(small, H * 0.885, S * 0.058, S, '500', 'Inter');
  } else if (way === 1) { // At night: a ring of it round the name, with stars in gold.
    gold((pen) => { for (let i = 0; i < 90; i++) { const r = 1.5 + next() ** 4 * 7; pen.beginPath(); pen.arc((i * 0.6180339 % 1) * W, (i * 0.7548776 % 1) * H, r, 0, TAU); pen.fill(); } pen.lineWidth = 5; pen.beginPath(); pen.arc(front, H * 0.5, S * 0.475, 0, TAU); pen.stroke(); });
    on.fillStyle = css(mix(ground, '#000', 0.35)); on.beginPath(); on.arc(front, H * 0.5, S * 0.455, 0, TAU); on.fill();
    const many = 12; for (let i = 0; i < many; i++) { const a = i / many * TAU - Math.PI / 2; sign(all[i % all.length]!, front + Math.cos(a) * S * 0.375, H * 0.5 + Math.sin(a) * S * 0.375, S * 0.135, a + Math.PI / 2); }
    on.fillStyle = css(ink); name(H * 0.49, S * (lines.length > 1 ? 0.115 : 0.15), S * 0.52); on.fillStyle = css(bright); say(small, H * 0.5 + S * 0.19, S * 0.042, S * 0.42, '500', 'Inter');
  } else if (way === 2) { // One very large, cut off at the edges.
    on.save(); on.beginPath(); on.rect(0, 0, W, H); on.clip(); on.fillStyle = css(mix(ground, light ? '#fff' : '#000', 0.22)); on.beginPath(); on.arc(front, H * 0.4, S * 0.52, 0, TAU); on.fill(); sign(last, front, H * 0.4, S * 0.86, 0.12, [css(light ? mix(ink, strong(body!), 0.35) : other), css(light ? other : mix(other, '#fff', 0.5))]); on.restore();
    on.fillStyle = css(ink); on.fillRect(0, H * 0.66, W, H * 0.34); gold((pen) => pen.fillRect(0, H * 0.655, W, H * 0.012)); on.fillStyle = css(ground); name(H * 0.795, S * (lines.length > 1 ? 0.12 : 0.19), S * 1.05); on.fillStyle = css(mix(ground, ink, 0.2)); say(small, H * 0.945, S * 0.046, S, '500', 'Inter');
  } else { // Strewn all over, with the name on a shield.
    for (let row = 0; row < 7; row++) for (let i = 0; i < 22; i++) sign(all[(i + row * 2) % all.length]!, (i + (row % 2) / 2) / 21 * W, (row + 0.35) / 6.3 * H, H * 0.115, next() * TAU);
    const w = S * 0.98, h = H * 0.52; on.save(); on.shadowColor = 'rgba(0,0,0,.35)'; on.shadowBlur = 24; on.fillStyle = css(ink); on.beginPath(); on.roundRect(front - w / 2, H * 0.24, w, h, h * 0.24); on.fill(); on.restore();
    gold((pen) => { pen.lineWidth = 6; pen.beginPath(); pen.roundRect(front - w / 2 + 14, H * 0.24 + 14, w - 28, h - 28, h * 0.24 - 14); pen.stroke(); }); on.fillStyle = css(ground); name(H * 0.465, S * (lines.length > 1 ? 0.14 : 0.2), w * 0.84); on.fillStyle = css(mix(ground, bright, 0.4)); say(small, H * 0.665, S * 0.05, w * 0.8, '500', 'Inter');
  }
  // Round the back: when it was made, and what from.
  on.fillStyle = css(way === 3 ? ink : ground); on.fillRect(0, 0, W * 0.13, H); on.fillRect(W * 0.87, 0, W * 0.13, H); on.fillStyle = css(way === 3 ? ground : ink); on.save(); on.textAlign = 'center'; on.textBaseline = 'middle'; on.font = `600 ${H * 0.045}px Inter, sans-serif`; on.translate(W * 0.925, H / 2); on.rotate(-Math.PI / 2); on.fillText(when, 0, 0, H * 0.9); on.restore(); on.save(); on.textAlign = 'center'; on.font = `600 ${H * 0.045}px Inter, sans-serif`; on.translate(W * 0.075, H / 2); on.rotate(-Math.PI / 2); on.fillText(made.parts.map(({ what }) => what.name).join(', '), 0, 0, H * 0.9); on.restore();
  return { map: textureOf(canvas, true), metal: textureOf(foil.canvas), paper: canvas };
}
function split(name: string) { const words = name.split(' '); let best = [name], least = 1e9; for (let i = 1; i < words.length; i++) { const two = [words.slice(0, i).join(' '), words.slice(i).join(' ')], most = Math.max(...two.map(({ length }) => length)); if (most < least) { least = most; best = two; } } return best; }

export type Bottle = ReturnType<typeof bottle>;
export function bottle(made: Made) {
  const shape = shapes[made.kind as BeerKind], all = new THREE.Group(), juice = juiceOf(made.parts), own = glassOf[made.kind as BeerKind], clear = made.kind === 'pale';
  const line = rounded(shape.line, 10), outside = finer([...line.slice(0, -1), ...rounded([[line.at(-1)![0], line.at(-1)![1] - 0.02], [shape.mouth, shape.high - 0.075, 0.01], [shape.mouth + 0.012, shape.high - 0.065, 0.008], [shape.mouth + 0.012, shape.high - 0.012, 0.01], [shape.mouth - 0.006, shape.high]], 4)] as Point[], 0.03);
  const skin = glass(own, clear ? { attenuationDistance: 0.6 } : { attenuationDistance: 0.11 }), body = new THREE.Mesh(lathe(outside, 128), skin);
  const full = shape.high * 0.8, inner = finer(line.filter(([, y]) => y < full).map(([r, y]): Point => [Math.max(0, r - 0.022), Math.max(0.022, y)]), 0.03), top = inner.at(-1)!; inner.push([0, top[1]]);
  const drink = liquid(clear ? juice : mix(juice, own, 0.3), clear ? 0.8 : 0.45), wet = new THREE.Mesh(lathe(inner, 72), drink); wet.name = 'drink';
  const paperHigh = shape.to - shape.from, r = shape.wide + 0.0025, around = 5.1, art = label(made, r * around, paperHigh);
  const paper = new THREE.Mesh(new THREE.CylinderGeometry(r, r, paperHigh, 128, 1, true, -around / 2, around), new THREE.MeshPhysicalMaterial({ map: art.map, metalnessMap: art.metal, metalness: 1, roughness: 0.42, envMapIntensity: 1.1, side: THREE.DoubleSide })); paper.position.y = (shape.from + shape.to) / 2; paper.name = 'label';
  all.add(body, wet, paper);
  const lid = new THREE.Group(), last = made.parts.at(-1)!.what, tint = mix(last.juice, last.colour, 0.6), y = shape.high;
  if (shape.cap === 'crown') {
    const cap = new THREE.CylinderGeometry(1, 1, 1, 126, 8), p = cap.getAttribute('position')!; for (let i = 0; i < p.count; i++) { const h = p.getY(i) + 0.5, a = Math.atan2(p.getZ(i), p.getX(i)), flat = Math.hypot(p.getX(i), p.getZ(i)), r = (shape.mouth + 0.018 + (1 - h) ** 1.6 * 0.016 * (1 + 0.9 * Math.cos(a * 21))) * (h > 0.86 ? 1 - (h - 0.86) * 0.7 : 1); p.setXYZ(i, Math.cos(a) * r * flat, h * 0.05 + (1 - flat) * (h > 0.99 ? 0.004 : 0), Math.sin(a) * r * flat); } cap.computeVertexNormals();
    const metal = new THREE.Mesh(cap, new THREE.MeshPhysicalMaterial({ color: tint, metalness: 0.55, roughness: 0.26, clearcoat: 0.9, clearcoatRoughness: 0.12 })); metal.position.y = y - 0.036; lid.add(metal);
  } else if (shape.cap === 'cork') {
    const cork = new THREE.Mesh(lathe(finer(rounded([[0.066, -0.05], [0.068, 0.0, 0.01], [0.096, 0.03, 0.03], [0.09, 0.1, 0.04], [0, 0.112]], 6), 0.015), 48), soft({ color: '#c79a66', roughness: 0.85, bumpMap: wood(), bumpScale: 1, through: 0.06 })); cork.position.y = y; lid.add(cork);
    const wire = new THREE.MeshStandardMaterial({ color: '#d8b45c', metalness: 1, roughness: 0.25 }), ring = new THREE.Mesh(new THREE.TorusGeometry(shape.mouth + 0.015, 0.006, 10, 64), wire); ring.rotation.x = Math.PI / 2; ring.position.y = y - 0.075; lid.add(ring);
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.5, curve = new THREE.CatmullRomCurve3([[shape.mouth + 0.017, y - 0.075], [shape.mouth + 0.022, y + 0.0], [0.099, y + 0.05], [0.07, y + 0.112], [0, y + 0.12]].map(([r, h]) => new THREE.Vector3(Math.cos(a) * r!, h, Math.sin(a) * r!))); lid.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 30, 0.0042, 8), wire)); }
    const plate = new THREE.Mesh(lathe([[0, 0.012], [0.05, 0.01], [0.062, 0.004], [0.062, 0]], 48), new THREE.MeshPhysicalMaterial({ color: tint, metalness: 0.5, roughness: 0.3, clearcoat: 1 })); plate.position.y = y + 0.111; lid.add(plate);
  } else {
    const china = new THREE.Mesh(lathe(finer(rounded([[0, 0], [0.074, 0, 0.012], [0.078, 0.035, 0.02], [0.045, 0.075, 0.03], [0, 0.082]], 6), 0.012), 48), soft({ color: '#f4eee4', roughness: 0.15, clearcoat: 1, through: 0.05 })); china.position.y = y + 0.012; const rubber = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.013, 12, 48), new THREE.MeshStandardMaterial({ color: tint, roughness: 0.6 })); rubber.rotation.x = Math.PI / 2; rubber.position.y = y + 0.006; lid.add(china, rubber);
    const wire = new THREE.MeshStandardMaterial({ color: '#cfd3d8', metalness: 1, roughness: 0.22 }); for (const side of [-1, 1]) { const curve = new THREE.CatmullRomCurve3([[0.0, 0.105], [0.06, 0.1], [0.108, 0.03], [0.104, -0.08], [0.094, -0.13]].map(([x, h]) => new THREE.Vector3(side * x!, y + h!, 0.0))); lid.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.0062, 8), wire)); } const ring = new THREE.Mesh(new THREE.TorusGeometry(shape.mouth + 0.012, 0.0055, 8, 48), wire); ring.rotation.x = Math.PI / 2; ring.position.y = y - 0.13; lid.add(ring);
  }
  all.add(lid); all.traverse((one) => { if (one instanceof THREE.Mesh) one.castShadow = one !== wet; }); wet.receiveShadow = false;
  return { all, lid, wet, high: shape.high, drink, paper: art.paper };
}

type Cup = { line: [number, number, number?][]; full: number };
const cups: Record<BeerKind, Cup> = {
  stout: { line: [[0, 0], [0.15, 0, 0.02], [0.155, 0.05, 0.02], [0.21, 0.42, 0.12], [0.205, 0.62]], full: 0.56 },
  red: { line: [[0, 0], [0.15, 0, 0.012], [0.145, 0.018, 0.01], [0.028, 0.045, 0.03], [0.026, 0.14, 0.03], [0.17, 0.26, 0.12], [0.205, 0.44, 0.12], [0.165, 0.62, 0.1], [0.185, 0.7]], full: 0.6 },
  pale: { line: [[0, 0], [0.145, 0, 0.02], [0.15, 0.04, 0.02], [0.2, 0.7]], full: 0.62 },
  sour: { line: [[0, 0], [0.15, 0, 0.012], [0.145, 0.016, 0.01], [0.024, 0.04, 0.03], [0.022, 0.22, 0.03], [0.24, 0.34, 0.14], [0.265, 0.5, 0.06], [0.255, 0.56]], full: 0.49 },
  wheat: { line: [[0, 0], [0.13, 0, 0.02], [0.135, 0.05, 0.03], [0.1, 0.16, 0.12], [0.19, 0.66, 0.2], [0.165, 0.86]], full: 0.76 },
};
/** A glass of it, with bubbles and a head of foam. `pour` fills it. */
export function pint(made: Pick<Made, 'kind' | 'parts'>) {
  const cup = cups[made.kind as BeerKind], all = new THREE.Group(), out = finer(rounded(cup.line, 10), 0.02), walls: Point[] = [...out, ...rounded([[out.at(-1)![0], out.at(-1)![1]], [out.at(-1)![0] - 0.004, out.at(-1)![1] + 0.006, 0.003], [out.at(-1)![0] - 0.01, out.at(-1)![1]]], 3)];
  const bowlFrom = made.kind === 'sour' ? 0.235 : made.kind === 'red' ? 0.155 : 0.035, inner = out.filter(([r, y]) => y > bowlFrom && r > 0.03).map(([r, y]): Point => [r - 0.014, y]), wideAt = (h: number) => { for (let i = 1; i < inner.length; i++) if (inner[i]![1] >= h) return inner[i]![0]; return inner.at(-1)![0]; };
  const juice = juiceOf(made.parts), drink = liquid(juice, 0.95), wet = new THREE.Mesh(new THREE.BufferGeometry(), drink), foam = new THREE.Mesh(new THREE.BufferGeometry(), soft({ color: mix('#fff8ea', juice, 0.12), roughness: 0.75, bumpMap: textureOfFoam(), bumpScale: 0.8, through: 0.2 }));
  const next = chance(juice), many = 60, dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0042, 8, 6), new THREE.MeshBasicMaterial({ color: mix(juice, '#ffffff', 0.7) }), many), seeds = Array.from({ length: many }, () => [next() * TAU, next(), next(), 0.5 + next()] as const), m = new THREE.Matrix4();
  let level = 0;
  function pour(much: number) {
    level = bowlFrom + (cup.full - bowlFrom) * much; wet.visible = foam.visible = dots.visible = much > 0.01; if (!wet.visible) return;
    const body = [[0, bowlFrom] as Point, ...inner.filter(([, y]) => y < level), [wideAt(level), level] as Point, [0, level] as Point]; wet.geometry.dispose(); wet.geometry = lathe(body, 64);
    const w = wideAt(level), thick = 0.075 * Math.min(1, much * 1.4), top = Math.min(level + thick, out.at(-1)![1] + 0.02), over = wideAt(top); foam.geometry.dispose(); const cap = lathe(finer(rounded([[0, level], [w, level], [over, top - 0.012, 0.015], [over * 0.86, top + 0.012, 0.03], [0, top + 0.016]], 5), 0.015), 64), p = cap.getAttribute('position')!; for (let i = 0; i < p.count; i++) if (p.getY(i) > top - 0.005) p.setY(i, p.getY(i) + 0.004 * Math.sin(p.getX(i) * 60) * Math.cos(p.getZ(i) * 70)); cap.computeVertexNormals(); foam.geometry = cap;
  }
  function fizz(seconds: number) { if (!dots.visible) return; seeds.forEach(([a, r, start, speed], i) => { const t = (start + seconds * 0.16 * speed) % 1, y = bowlFrom + t * (level - bowlFrom), w = wideAt(y) - 0.002; m.makeTranslation(Math.cos(a) * w * (0.86 + 0.14 * r), y, Math.sin(a) * w * (0.86 + 0.14 * r)); dots.setMatrixAt(i, m); }); dots.instanceMatrix.needsUpdate = true; }
  const body = new THREE.Mesh(lathe(walls, 96), glass('#ffffff', { attenuationDistance: 4, thickness: 0.03 }));
  all.add(body, wet, foam, dots); foam.castShadow = body.castShadow = true; pour(1); fizz(0);
  return { all, pour, fizz, drink, high: out.at(-1)![1] };
}
let bubbled: THREE.Texture | undefined;
function textureOfFoam() { if (bubbled) return bubbled; const { canvas, on } = canvasOf(256), next = chance('foam'); on.fillStyle = '#aaa'; on.fillRect(0, 0, 256, 256); for (let i = 0; i < 1400; i++) { const x = next() * 256, y = next() * 256, r = 1 + next() ** 3 * 6; on.fillStyle = `rgba(${next() > 0.5 ? '255,255,255' : '60,60,60'},.4)`; on.beginPath(); on.arc(x, y, r, 0, TAU); on.fill(); } bubbled = textureOf(canvas); bubbled.repeat.set(3, 1); return bubbled; }

/** The jar it stands in for a few nights, with what went in floating in it. */
export function jar() {
  const all = new THREE.Group(), line = rounded([[0, 0], [0.5, 0, 0.09], [0.53, 0.55, 0.2], [0.42, 0.92, 0.2], [0.13, 1.06, 0.1], [0.125, 1.26, 0.02], [0.145, 1.28, 0.01], [0.145, 1.31]], 12), body = new THREE.Mesh(lathe(finer(line, 0.03), 144), glass('#e8f6f0', { attenuationDistance: 2.4, thickness: 0.05 }));
  const drink = liquid('#d9b25a', 0.85), wet = new THREE.Mesh(new THREE.BufferGeometry(), drink), foam = new THREE.Mesh(new THREE.BufferGeometry(), soft({ color: '#f6ead2', roughness: 0.8, bumpMap: textureOfFoam(), bumpScale: 1, through: 0.2 })), inner = finer(line, 0.03).map(([r, y]): Point => [Math.max(0, r - 0.022), Math.max(0.022, y)]);
  const wideAt = (h: number) => { for (let i = 1; i < inner.length; i++) if (inner[i]![1] >= h && inner[i]![0] > 0.05) return inner[i]![0]; return 0.1; };
  const next = chance('jar'), many = 160, dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.008, 10, 8), new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.1, transparent: true, opacity: 0.8 }), many), seeds = Array.from({ length: many }, () => [next() * TAU, next(), next(), 0.5 + next()] as const), m = new THREE.Matrix4();
  const cork = new THREE.Mesh(lathe(finer(rounded([[0.08, 1.2], [0.118, 1.22, 0.01], [0.13, 1.37, 0.012], [0, 1.37]], 5), 0.02), 48), soft({ color: '#c79a66', roughness: 0.9, bumpMap: wood(), bumpScale: 1, through: 0.06 }));
  const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 1.3, 0], [0, 1.5, 0], [0.045, 1.57, 0], [0.09, 1.5, 0], [0.09, 1.44, 0], [0.135, 1.4, 0], [0.18, 1.46, 0], [0.18, 1.62, 0]].map(([x, y, z]) => new THREE.Vector3(x, y, z))), 90, 0.02, 14), new THREE.MeshStandardMaterial({ color: '#dc9a68', metalness: 1, roughness: 0.22 })), bulbs = [[0.0, 1.47], [0.09, 1.47], [0.18, 1.53]].map(([x, y]) => { const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.046, 28, 20), tube.material); bulb.position.set(x!, y!, 0); return bulb; });
  all.add(body, wet, foam, dots, cork, tube, ...bulbs); body.castShadow = cork.castShadow = true;
  const floats = new THREE.Group(); all.add(floats);
  let level = 0;
  return { all, floats, drink, high: 1.62,
    fill(much: number, head = 0.3) { level = 0.022 + much * 0.8; wet.visible = foam.visible = much > 0.01; dots.visible = wet.visible && head > 0; if (!wet.visible) return; wet.geometry.dispose(); wet.geometry = lathe([[0, 0.022], ...inner.filter(([, y]) => y > 0.022 && y < level), [wideAt(level), level], [0, level]] as Point[], 96); const top = level + 0.012 + head * 0.12; foam.geometry.dispose(); const cap = lathe(finer(rounded([[0, level], [wideAt(level) - 0.002, level], [wideAt(top) - 0.004, top, 0.02], [0, top + 0.01]], 5), 0.02), 96), p = cap.getAttribute('position')!; for (let i = 0; i < p.count; i++) if (p.getY(i) > top - 0.01) p.setY(i, p.getY(i) + 0.007 * (Math.sin(p.getX(i) * 34) * Math.cos(p.getZ(i) * 29) + Math.sin(p.getX(i) * 71 + 2))); cap.computeVertexNormals(); foam.geometry = cap; },
    float(all: Ingredient[]) { floats.clear(); all.forEach((one, k) => { for (let i = 0; i < 3; i++) { const thing = fruit(one, 0.52), a = (k + i / 3) / all.length * TAU + i * 2.1, r = 0.41 - (i % 2) * 0.04; thing.userData = { a, r, y: 0.14 + ((k * 3 + i) * 0.37 % 1) * 0.52, spin: i }; floats.add(thing); } }); },
    /** Everything in it that moves: bubbles go up along the glass, what floats turns. */
    stir(seconds: number, busy = 1) { seeds.forEach(([a, r, start, speed], i) => { const t = (start + seconds * 0.12 * speed * busy) % 1, y = 0.05 + t * (level - 0.06), w = wideAt(y) - 0.012; m.makeScale(0.5 + r * 0.9, 0.5 + r * 0.9, 0.5 + r * 0.9).setPosition(Math.cos(a + t * 0.3) * w, y, Math.sin(a + t * 0.3) * w); dots.setMatrixAt(i, m); }); dots.instanceMatrix.needsUpdate = true; for (const thing of floats.children) { const { a, r, y, spin } = thing.userData as { a: number; r: number; y: number; spin: number }, at = a + seconds * 0.06; const h = Math.min(y, level - 0.08) + Math.sin(seconds * 0.5 + a * 3) * 0.02, w = wideAt(h) - 0.058; void r; thing.visible = level > 0.1; thing.position.set(Math.cos(at) * w, h, Math.sin(at) * w); thing.rotation.set(Math.sin(seconds * 0.3 + spin) * 0.5, -at + Math.PI / 2 + spin, Math.cos(seconds * 0.25 + a) * 0.5); } } };
}
export { shapes as bottles };
