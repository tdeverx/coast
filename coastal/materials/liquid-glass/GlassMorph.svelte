<script lang="ts">
  // Layout and motion adapted from upstream GlassMorph (MIT; see vendor/LICENSE).
  import { untrack, type Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import GlassGroup from './GlassGroup.svelte';
  import { createSpring, springSet, springTo, stepSpring, type SurfaceOptions } from './vendor';
  import { forecastSprings, lookAhead } from './vendor/scene/ios/forecast';
  import { useMaterialScene } from './scene-context';
  import { morphPose, morphScale } from './surface-context';

  type GroupLook = Pick<SurfaceOptions, 'material' | 'tint' | 'appearance' | 'floating' | 'labelsInGlass' | 'liftable' | 'adaptive'>;
  type Props = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & GroupLook & {
    expanded: boolean;
    pieces: Snippet[];
    options?: SurfaceOptions;
    /** A number of px, or any CSS length. */
    gap?: number | string;
    /** The spring it opens and closes with. Left out, it keeps upstream's own pair. */
    motion?: { response: number; bounce: number };
    /** Coast: `left` runs from the right, and keeps the first piece where it is instead of in the middle. */
    orientation?: 'horizontal' | 'vertical' | 'left';
    /** Coast: the width of the first piece. */
    first?: number;
    spacing?: number;
  };
  let {
    expanded, pieces, options, gap = 16, orientation = 'horizontal', spacing = 12, motion, first = $bindable(0),
    style = '', material, tint, appearance, floating, labelsInGlass, liftable, adaptive, ...attrs
  }: Props = $props();
  let host = $state<HTMLDivElement>();
  const readScene = useMaterialScene();
  const elastic = createSpring(Number(untrack(() => expanded)));
  const pieceScale = (p: number) => 1 - (1 - Math.min(1, Math.max(0, p))) ** 2;
  let origin: Array<{ node: HTMLDivElement; x: number; y: number }> = [];
  let revision = 0;

  function draw(value: number, moving = false) {
    if (!host) return;
    const scene = readScene?.();
    const ahead = moving && scene?.controllers
      ? lookAhead(revision, () => forecastSprings([elastic], () => elastic.value).map((f) => f.value))
      : undefined;
    // Coast: to the left the pieces flow together on their way only, and are whole on their own once they are there.
    const way = Math.min(1, Math.max(0, value));
    morphScale.set(host, orientation === 'left' ? 2 * way * (1 - way) : pieceScale(value));
    for (const [i, { node, x, y }] of origin.entries()) {
      const poseAt = (p: number) => ({ x: x * (1 - p), y: y * (1 - p), scale: i ? pieceScale(p) : 1 });
      const styleAt = (p: number) => {
        const pose = poseAt(p);
        const fade = Math.max(0, Math.min(1, (p - 0.25) * 2));
        return {
          transform: `translate(${pose.x}px,${pose.y}px) scale(${pose.scale})`,
          opacity: i ? String(fade * fade * (3 - 2 * fade)) : '1',
        };
      };
      if (scene?.controllers) {
        morphPose.set(node, poseAt(value));
        scene.glide(node, styleAt(value), ahead?.plan(styleAt));
      } else {
        const next = styleAt(value);
        node.style.transform = next.transform;
        node.style.opacity = next.opacity;
      }
    }
  }

  $effect(() => {
    if (!host) return;
    const root = host;
    const count = pieces.length;
    const nodes = Array.from(root.querySelectorAll<HTMLDivElement>(':scope > [data-lg-piece]')).slice(0, count);
    const layout = () => {
      first = nodes[0]?.offsetWidth ?? 0;
      const middle = orientation === 'left' && nodes[0]
        ? { x: nodes[0].offsetLeft + first / 2, y: nodes[0].offsetTop + nodes[0].offsetHeight / 2 }
        : { x: root.clientWidth / 2, y: root.clientHeight / 2 };
      origin = nodes.map((node) => ({
        node,
        x: middle.x - node.offsetWidth / 2 - node.offsetLeft,
        y: middle.y - node.offsetHeight / 2 - node.offsetTop,
      }));
      draw(elastic.value);
      readScene?.()?.requestFrame();
    };
    untrack(layout);
    const observer = new ResizeObserver(layout);
    observer.observe(root);
    for (const node of nodes) observer.observe(node);
    return () => {
      observer.disconnect();
      morphScale.delete(root);
      for (const node of nodes) morphPose.delete(node);
    };
  });

  $effect(() => {
    const scene = readScene?.();
    const open = expanded;
    const target = Number(open);
    revision += 1;
    if (scene?.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches || (!elastic.active && elastic.value === target)) {
      springSet(elastic, target);
      untrack(() => draw(target));
      scene?.requestFrame();
      return;
    }
    springTo(elastic, target, motion ? { dampingRatio: 1 - motion.bounce, response: motion.response } : { dampingRatio: open ? 0.91 : 0.94, response: open ? 0.46 : 0.42 });
    const tick = (_now: number, dt: number) => {
      const moving = stepSpring(elastic, dt);
      draw(elastic.value, moving);
      return moving;
    };
    if (scene) return scene.animate(tick, { movesLayout: true });
    let id: number;
    let last = performance.now();
    const frame = (now: number) => {
      const dt = (now - last) / 1_000;
      last = now;
      if (tick(now, dt)) id = requestAnimationFrame(frame);
    };
    id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
  });
</script>

<GlassGroup
  {...attrs}
  {options}
  {spacing}
  {material}
  {tint}
  {appearance}
  {floating}
  {labelsInGlass}
  {liftable}
  {adaptive}
  bind:element={host}
  data-lg-morph=""
  data-expanded={expanded}
  style={`gap:${typeof gap === 'number' ? `${gap}px` : gap};flex-direction:${{ horizontal: 'row', vertical: 'column', left: 'row-reverse' }[orientation]};${style}`}
>
  {#each pieces as piece, i}
    <div data-lg-piece inert={!expanded && i > 0}>
      {@render piece()}
    </div>
  {/each}
</GlassGroup>
