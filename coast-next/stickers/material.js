// What a thin edge or a plate is made of. Nothing is drawn on it: a theme only shows in the colour and in how the light falls. Every spot is worked out from how far it is from the logo and which way is out.
import { rgb } from './borders.js';

/** One material for every theme: its kind and its colour. Without one, a title gets satin in its own colour. */
export const materials = { vampire: ['enamel', '#7a0c18'], ghost: ['pearl', '#c9d3dc'], witch: ['enamel', '#4a2b6b'], zombie: ['rust', '#8a4b2a'], nuclear: ['enamel', '#d9a514'], cyber: ['oil', '#2b3350'], robot: ['brushed', '#a4abb3'], space: ['brushed', '#2f3f66'], ufo: ['oil', '#3f7f6a'], dragon: ['polished', '#9a6a3a'], royal: ['polished', '#cfa245'], pirate: ['wood', '#6d4526'], sea: ['glass', '#3f8f9c'], music: ['enamel', '#17171b'], toy: ['enamel', '#cf2a2a'], spy: ['brushed', '#4b5058'], detective: ['leather', '#6a4327'], war: ['matte', '#59603c'], school: ['wood', '#c39a4c'], wild: ['wood', '#56643a'], paw: ['leather', '#a5753f'], love: ['polished', '#d79a8c'], hero: ['enamel', null], dino: ['stone', '#8b8068'], time: ['polished', '#b3894a'] };
export const made = { enamel: 'Enamel', pearl: 'Pearl', rust: 'Rust', oil: 'Oil on steel', brushed: 'Brushed metal', polished: 'Polished metal', wood: 'Wood', glass: 'Sea glass', leather: 'Leather', matte: 'Matte paint', stone: 'Stone', satin: 'Satin' };
export const materialOf = (theme, own) => { const [kind, colour] = materials[theme] ?? ['satin']; return [kind, rgb(colour ?? own)]; };

const spot = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const cloud = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return (spot(i, j) * (1 - u) + spot(i + 1, j) * u) * (1 - v) + (spot(i, j + 1) * (1 - u) + spot(i + 1, j + 1) * u) * v; };
/** How much lighter or darker a spot is, from -1 to 1. `turn`: which way is out. `over`: 0 at the inside of the edge, 1 at the outside. `flat`: a plate instead of an edge, so the light lies across all of it. */
const light = {
  enamel: (x, y, turn, over, flat) => (flat ? 0.05 * Math.cos((x + y) / 150) : 0.16 * Math.cos(turn + 2.2) + 0.75 * Math.max(0, 1 - Math.abs(over - 0.66) * 7) * Math.max(0, Math.cos(turn + 2.1)) ** 2),
  pearl: (x, y, turn, over) => 0.22 * Math.sin(turn * 2 + (x - y) / 90) + 0.12 * Math.sin(over * 5),
  rust: (x, y) => (cloud(x / 13, y / 13) - 0.5) * 0.75 + (spot(x, y) - 0.5) * 0.16,
  oil: (x, y, turn, over, flat) => (flat ? 0.06 * Math.cos((x - y) / 120) : 0.3 * Math.cos(turn + 2.2)),
  brushed: (x, y, turn, over, flat) => (flat ? 0.08 * Math.cos((x - y) / 130) : 0.3 * Math.cos(turn * 2 - 0.8)) + (cloud(x / 46, y * 1.3) - 0.5) * 0.34,
  polished: (x, y, turn, over, flat) => (flat ? 0.16 * Math.cos((x + y) / 75) : 0.34 * Math.cos(turn * 2 - 1) + 0.24 * Math.cos(turn * 5 + 1) + 0.1),
  wood: (x, y) => 0.26 * Math.sin(y / 2.6 + cloud(x / 60, y / 14) * 9) + (cloud(x / 30, y / 2) - 0.5) * 0.3,
  glass: (x, y, turn, over, flat) => (flat ? (cloud(x / 50, y / 50) - 0.5) * 0.2 : 0.5 * over - 0.2 + 0.25 * Math.cos(turn + 2.2)) + (spot(x, y) - 0.5) * 0.1,
  leather: (x, y) => (cloud(x / 4, y / 4) - 0.5) * 0.5 + (cloud(x / 26, y / 26) - 0.5) * 0.3,
  matte: (x, y) => (spot(x, y) - 0.5) * 0.12,
  stone: (x, y) => (cloud(x / 9, y / 9) - 0.5) * 0.45 + (spot(x, y) - 0.5) * 0.22,
  satin: (x, y, turn, over, flat) => (flat ? 0.05 * Math.cos((x + y) / 170) : 0.22 * Math.cos(turn + 2.2)),
};
/** Which colours a spot leans to, for the two that have more than one. */
const sheen = { oil: (x, y, turn) => { const a = turn * 1.5 + (x + y) / 110; return [0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.cos(a + 2.1), 0.5 + 0.5 * Math.cos(a + 4.2)]; }, pearl: (x, y, turn) => { const a = turn * 2 + (x - y) / 100; return [0.85 + 0.15 * Math.cos(a), 0.85 + 0.15 * Math.cos(a + 2.1), 0.85 + 0.15 * Math.cos(a + 4.2)]; } };
/** The colour of one spot. */
export function shade([kind, base], x, y, turn, over, flat) {
  const l = light[kind](x, y, turn, over, flat) * (flat ? 0.45 : 1), tint = sheen[kind]?.(x, y, turn), lean = kind === 'oil' ? (flat ? 0.18 : 0.55) : 0.45;
  return base.map((v, i) => { const c = tint ? v + (tint[i] * 235 - v) * lean : v; return l > 0 ? c + (255 - c) * Math.min(1, l) : c * (1 + Math.max(-1, l)); });
}
