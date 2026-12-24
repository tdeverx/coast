import type { SurfaceOptions } from './liquid-glass/vendor';
import { blur, glass } from '../tokens/materials';

/** What a surface can be made of. `fill` is a plain tint, the other two bend or blur what is behind them. */
export type MaterialName = 'glass' | 'blur' | 'fill';
export type Edge = 'top' | 'right' | 'bottom' | 'left';

// The direction the blur builds in: the screen's right is 0, clockwise from there.
const angles: Record<Edge, number> = { right: 0, bottom: 90, left: 180, top: 270 };

/** The one place a material's name turns into what the renderer draws. */
export function drawn(material: 'glass' | 'blur', edge: Edge = 'bottom'): SurfaceOptions {
  if (material === 'glass') return { optics: glass };
  return { material: 'clear', smoothing: 0, specular: false, adaptive: false, optics: { ...blur, progressiveAngle: angles[edge] } };
}
