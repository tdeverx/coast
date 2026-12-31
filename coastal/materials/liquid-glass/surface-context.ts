import { getContext, setContext } from 'svelte';
import type { Plain } from '../materials';
import type { Appearance, GlassScene, GlassSurfaceHandle, Radii, Rect, Shape, SurfaceOptions } from './vendor';

const surfaceKey = Symbol('coast-glass-surface');
const groupKey = Symbol('coast-glass-group');
const fallbackKey = Symbol('coast-glass-fallback');
export type MaterialGroup = {
  /** The finish all of it shares, when that is no glass. */
  readonly plain?: Plain;
  /** Whether the page draws it. While the glass is only on its way it has `plain` too, and both are there. */
  readonly flat: boolean;
  /** One of them came, or has another size. */
  touch(): void;
  /** Something in it flows, whatever stands close. Gives back a way to say that it is done. */
  flowing(): () => void;
  addSurface(node: HTMLElement, options?: SurfaceOptions): GlassSurfaceHandle;
};

export const provideSurface = (read: () => GlassSurfaceHandle | undefined) => setContext(surfaceKey, read);
export const useMaterialSurface = () => getContext<(() => GlassSurfaceHandle | undefined) | undefined>(surfaceKey);
export const provideMaterialGroup = (group: MaterialGroup | undefined) => setContext(groupKey, group);
export const provideFallbackAppearance = (read: () => Appearance | undefined) => setContext(fallbackKey, read);
export const useFallbackAppearance = () => getContext<(() => Appearance | undefined) | undefined>(fallbackKey);
export const useMaterialGroup = () => getContext<MaterialGroup | undefined>(groupKey);

export function rectWithin(node: Element, host: HTMLElement): Rect {
  const a = node.getBoundingClientRect();
  const b = host.getBoundingClientRect();
  const sx = b.width ? host.offsetWidth / b.width : 1;
  const sy = b.height ? host.offsetHeight / b.height : 1;
  return { x: (a.x - b.x) * sx, y: (a.y - b.y) * sy, width: a.width * sx, height: a.height * sy };
}

/** The predicted transform for a morph piece while iOS plays it in the compositor. */
export const morphPose = new WeakMap<HTMLElement, { x: number; y: number; scale: number }>();
export const morphScale = new WeakMap<HTMLElement, number>();
/** How much longer the thread of glass is that hangs between two that are `joined`, from 0, apart, to 1, one. The same for all that splits and joins. */
export const thread = (joined: number) => 1 + Math.min(1, Math.max(0, joined)) * 0.64;
/** Where the glass has drawn a group once, so that the first one that flows doesn't have to wait for the renderer to get ready. */
export const readied = new WeakSet<GlassScene>();
/** How far a piece that comes apart from others all at once is still one with them. */
export const joinedTo = new WeakMap<HTMLElement, number>();

export function groupRect(node: HTMLElement, host: HTMLElement): Rect {
  const piece = node.closest<HTMLElement>('[data-lg-piece]');
  const pose = piece && morphPose.get(piece);
  if (!piece || !pose || piece.parentElement !== host) return rectWithin(node, host);
  // Within the piece, so that a press or a rebound of its own shows while the piece is still on its way.
  const at = rectWithin(node, piece);
  return {
    x: piece.offsetLeft + pose.x + piece.offsetWidth * (1 - pose.scale) / 2 + at.x * pose.scale,
    y: piece.offsetTop + pose.y + piece.offsetHeight * (1 - pose.scale) / 2 + at.y * pose.scale,
    width: at.width * pose.scale,
    height: at.height * pose.scale,
  };
}

/**
 * A member's shape where its group draws it. `box` is where the member stands now, `size` how big it is laid out.
 * Pressing and pulling stretch the two sides differently, so each has its own scale. Corners follow the short side and stay round.
 */
export function shapeWithin(shape: Shape, box: Rect, size: { width: number; height: number }): Shape {
  const x = box.width / (size.width || 1), y = box.height / (size.height || 1);
  const corner = Math.min(box.width, box.height) / (Math.min(size.width, size.height) || 1);
  const { rect: r, radii: [a, b, c, d] } = shape;
  return {
    ...shape,
    rect: { x: box.x + r.x * x, y: box.y + r.y * y, width: r.width * x, height: r.height * y },
    radii: [a * corner, b * corner, c * corner, d * corner] as Radii,
  };
}

/** Where something is laid out, whatever is moving it at the moment. */
export function placeOf(node: HTMLElement) {
  let x = 0, y = 0;
  for (let at: HTMLElement | null = node; at; at = at.offsetParent as HTMLElement | null) { x += at.offsetLeft; y += at.offsetTop; }
  return { x, y, width: node.offsetWidth, height: node.offsetHeight };
}
