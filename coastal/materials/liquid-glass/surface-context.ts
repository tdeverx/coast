import { getContext, setContext } from 'svelte';
import type { Appearance, GlassSurfaceHandle, Rect, SurfaceOptions } from './vendor';

const surfaceKey = Symbol('coast-glass-surface');
const groupKey = Symbol('coast-glass-group');
const fallbackKey = Symbol('coast-glass-fallback');
export type MaterialGroup = {
  addSurface(node: HTMLElement, options?: SurfaceOptions): GlassSurfaceHandle;
};

export const provideSurface = (read: () => GlassSurfaceHandle | undefined) => setContext(surfaceKey, read);
export const useMaterialSurface = () => getContext<(() => GlassSurfaceHandle | undefined) | undefined>(surfaceKey);
export const provideMaterialGroup = (group: MaterialGroup) => setContext(groupKey, group);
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

export function groupRect(node: HTMLElement, host: HTMLElement): Rect {
  const piece = node.closest<HTMLElement>('[data-lg-piece]');
  const pose = piece && morphPose.get(piece);
  if (!piece || !pose || piece.parentElement !== host) return rectWithin(node, host);
  const at = node.offsetParent === piece
    ? { x: node.offsetLeft, y: node.offsetTop, width: node.offsetWidth, height: node.offsetHeight }
    : rectWithin(node, piece);
  return {
    x: piece.offsetLeft + pose.x + piece.offsetWidth * (1 - pose.scale) / 2 + at.x * pose.scale,
    y: piece.offsetTop + pose.y + piece.offsetHeight * (1 - pose.scale) / 2 + at.y * pose.scale,
    width: at.width * pose.scale,
    height: at.height * pose.scale,
  };
}
