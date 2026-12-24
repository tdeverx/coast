// Fixed iOS thumb stage adapted from upstream React bindings (MIT; see ../vendor/LICENSE).
import type { GlassScene, Shape } from '../vendor';
import type { GlidePlan } from '../vendor/scene/ios/glide';
import { useMaterialScene } from '../scene-context';

type Size = { width: number; height: number };

export function thumbRoom(size: Size, pull: number) {
  const overhang = Math.ceil(size.width * .62 + pull);
  return { overhang, overhangY: Math.min(overhang, Math.ceil(size.height)) };
}
export function thumbStage(knob: () => HTMLElement | undefined, fallback: Size) {
  const scene = useMaterialScene();
  const fixed = $derived(!!scene?.()?.controllers);
  let size = $state.raw(fallback);
  function measure() {
    const node = knob();
    if (!node) return;
    const width = node.offsetWidth, height = node.offsetHeight;
    if (width && height && (width !== size.width || height !== size.height)) size = { width, height };
  }
  $effect(() => {
    const node = knob();
    if (!fixed || !node) return;
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(node);
    return () => resize.disconnect();
  });
  return { get fixed() { return fixed; }, get size() { return size; }, measure };
}
export function thumbTransform(size: Size, shapes: readonly Shape[], travel: number): string {
  const rect = shapes[0]?.rect;
  const dx = rect ? rect.x + (rect.width - size.width) / 2 : 0;
  const dy = rect ? rect.y + (rect.height - size.height) / 2 : 0;
  const scale = rect ? ` scale(${rect.width / size.width},${rect.height / size.height})` : '';
  return `translate3d(${travel + dx}px,${dy}px,0)${scale}`;
}
export function placeThumb(scene: GlassScene, knob: HTMLElement, size: Size, shapes: readonly Shape[], base: number, travel: number, plan?: GlidePlan) {
  scene.glide(knob, { transform: thumbTransform(size, shapes, travel) }, plan);
  return shapes.map((shape) => ({ ...shape, rect: { ...shape.rect, x: shape.rect.x + base + travel } }));
}
export function sliderFill(travel: number, half: number, fraction: number) {
  const effective = half * Math.min(1, fraction / .02, (1 - fraction) / .02);
  return effective + fraction * (travel + 2 * (half - effective));
}
