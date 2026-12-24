import type { SurfaceOptions } from './liquid-glass/vendor';
import { progressiveRamp } from './liquid-glass/vendor/render/progressive';
import { blur, clear, curve, glass, onPicture } from '../tokens/materials';

/** What a surface can be made of. `fill` is a plain tint, the others bend or blur what is behind them. */
export type MaterialName = 'glass' | 'clear' | 'blur' | 'fill';
export type Edge = 'top' | 'right' | 'bottom' | 'left';

// The direction the blur builds in: the screen's right is 0, clockwise from there.
const angles: Record<Edge, number> = { right: 0, bottom: 90, left: 180, top: 270 };

const sides: Edge[] = ['left', 'top', 'right', 'bottom'];

/** The one place a material's name turns into what the renderer draws. `tint` lies in the glass, under its light. `share` is how much of the blur there is while it comes and goes. `words`: words stand on a picture there, see `onPicture`. */
export function drawn(material: Exclude<MaterialName, 'fill'>, edge: Edge = 'bottom', falloff?: Edge, tint?: string, share = 1, words = false): SurfaceOptions {
  const most = words ? { progressiveBlur: onPicture.blur, progressiveCurve: onPicture.curve } : { progressiveBlur: blur.progressiveBlur! };
  // As in the lab, every finish starts from the sharp glass and the settings do the rest.
  if (material === 'glass') return { material: 'clear', optics: glass, tint };
  if (material === 'clear') return { material: 'clear', optics: clear };
  return { material: 'clear', smoothing: 0, specular: false, adaptive: false, optics: { ...blur, ...most, progressiveBlur: most.progressiveBlur * share, progressiveAngle: angles[edge], ...(falloff && { progressiveFalloff: sides.map((side) => (side === falloff ? 1 : 0)) as [number, number, number, number] }) } };
}

// Sixteen is the most the glass can read out of a mask.
const stops = Array.from({ length: 16 }, (_, i) => ({ at: i / 15, amount: progressiveRamp(i / 15, curve) }));

/** A colour that builds towards an edge on the same curve as the blur. */
export const fade = (edge: Edge, colour: string) =>
  `linear-gradient(to ${edge}, ${stops.map(({ at, amount }) => `color-mix(in srgb, ${colour} ${(amount * 100).toFixed(2)}%, transparent) ${at * 100}%`).join(', ')})`;

/** How the dark under words on a picture lets go. */
export type Fall = keyof typeof onPicture.dark;
const falling = (fall: Fall, colour: string, share = 1) => onPicture.dark[fall].map(([at, amount]) => `color-mix(in srgb, ${colour} ${(amount * share * 100).toFixed(2)}%, transparent) ${at * 100}%`).join(', ');
const back: Record<Edge, Edge> = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };
/** A colour at an edge that lets go like that. */
export const fall = (edge: Edge, how: Fall, colour: string) => `linear-gradient(to ${back[edge]}, ${falling(how, colour)})`;

/** Where a pool lies and how far it reaches, as shares of what it is in. */
const pools = { words: '82% 125% at 10% 100%', sky: '90% 105% at 24% 20%' };

/** A colour that is strongest in one place and runs out all round. In the corner where words start, or, on the curve of the blur, up where light would be. */
export const pool = (at: keyof typeof pools, colour: string, share = 1) =>
  at === 'words' ? `radial-gradient(${pools[at]}, ${falling('corner', colour, share)})` : `radial-gradient(${pools[at]}, ${stops.map(({ at, amount }) => `color-mix(in srgb, ${colour} ${((1 - amount) * 100).toFixed(2)}%, transparent) ${at * 100}%`).join(', ')})`;
