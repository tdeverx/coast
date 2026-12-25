<!--
  A stretch of sea with a lighthouse, for where there is nothing else to show. The weather says how things are, and from one
  to the next the sun moves, it never cuts. It is drawn, so it needs nothing to load. It fills what it stands in.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { springOf } from '../tokens/motion';
import { skies, type SkyName } from '../tokens/sky';
  import { useLink } from '../materials/linked.svelte';
  import { createSpring, springSet, springTo, stepSpring } from '../materials/liquid-glass/vendor';
import { useMaterialScene } from '../materials/liquid-glass/scene-context';
  import { vouchFor } from '../materials/liquid-glass/vendor/capture/media';
  import { resized } from '../materials/resized';
  import Shade from '../materials/Shade.svelte';
  import Swap from '../materials/Swap.svelte';
  import { glows, useBehind } from './behind';
  import { onScreen } from './shimmer';
  import { flat, painter, sharp, still as drawn, toward, type Painter } from './sky';
  let { weather, moves = false }: {
    /** On its way, nothing yet, it did not work, something is away, trying again, no connection, no such place, still being made. */
    weather: 'dawn' | 'clear' | 'overcast' | 'night' | 'search' | 'dark' | 'fog' | 'dusk';
    /** The water, the clouds and the lamp move. Only for one as large as a hero: all glass over it is drawn along with it. */
    moves?: boolean;
  } = $props();
  const behind = useBehind();
  const link = useLink(), scene = useMaterialScene();
  const live = $derived(moves && !link.still), now = $derived<SkyName>(weather);
  /** Steps of the size a still one is painted in, so it is not painted again for every px. */
  const STEP = 64;

  let picture = $state<string>(), broken = $state(false), seen = $state(false), canvas = $state.raw<HTMLCanvasElement>();
  const stands: Attachment<HTMLElement> = (node) => {
    const weather = now;
    return resized(() => {
      const { clientWidth: width, clientHeight: height } = node;
      if (!width || !height) return;
      const found = drawn(weather, skies[weather], sharp(Math.ceil(width / STEP) * STEP, Math.ceil(height / STEP) * STEP, devicePixelRatio));
      broken = !found; picture = found || undefined;
    }, node);
  };

  const runs: Attachment<HTMLCanvasElement> = (node) => {
    const brush: Painter | undefined = painter(node);
    if (!brush) { broken = true; return; }
    vouchFor(node);
    canvas = node;
    // One spring from where it is to where it goes, on refocus: the weather is everything around you, and changes along with the words on it.
    let at = untrack(() => flat(skies[now])), from = at, to = untrack(() => now), pace = skies[to].pace, was = pace, turn = 2.2, stop = () => {};
    const spring = createSpring(1);
    const draw = () => brush.paint(at, performance.now() / 1000, turn);
    const step = (dt: number) => {
      if (to !== now) { from = at; was = pace; to = now; springSet(spring, 0); springTo(spring, 1, springOf('refocus')); }
      stepSpring(spring, dt);
      at = toward(from, flat(skies[to]), spring.value);
      pace = was + (skies[to].pace - was) * spring.value;
      turn += Math.min(0.1, dt) * pace;
      draw();
      return true;
    };
    const size = resized(() => {
      const { width, height } = sharp(node.clientWidth || 1, node.clientHeight || 1, Math.min(devicePixelRatio, 1.5));
      if (node.width === width && node.height === height) return;
      Object.assign(node, { width, height });
      draw();
    }, node);
    const sight = onScreen(node, (is) => { seen = is; stop(); stop = is ? link.glide(step) : () => {}; });
    return () => { stop(); sight(); size(); canvas = undefined; seen = false; brush.drop(); };
  };
  // Its pictures go to the glass only while there is something to see.
  $effect(() => { const glass = scene?.(); if (glass && canvas && seen) return glass.addSource(canvas); });
</script>

<div class="sky" aria-hidden="true">
  {#if behind() === 'words'}{:else if behind() === 'glow' && !moves}<Shade glow={glows[weather]} from="top" />
  {:else if behind() === 'glow'}<Swap id={glows[weather]} what={glows[weather]} by="fade">{#snippet children(colour)}<Shade glow={colour} from="top" />{/snippet}</Swap>
  {:else if broken}<Shade glow="var(--info)" />
  {:else if live}<canvas {@attach runs}></canvas>
  {:else}<div class="still" {@attach stands}>{#if picture}<img src={picture} alt="" draggable="false" />{/if}</div>{/if}
</div>

<style>
  .sky, .still { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
  canvas, img { display: block; width: 100%; height: 100%; object-fit: cover; }
</style>
