<!-- The rough effects over the page, see `sketch.ts`. It finds what stands on the page the way the kit's own effects do. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { MediaQuery } from 'svelte/reactivity';
  import { air } from '../../coastal';
  import { inksAt } from '../../coastal/effects/inks';
  import { PAGE, watchLedges } from '../../coastal/effects/ledges';
  import { blown } from '../../coastal/effects/settings';
  import { useLink } from '../../coastal/materials/linked.svelte';
  import { resized } from '../../coastal/materials/resized';
  import type { All } from './layers';
  import { Sketch } from './sketch';
  let { set }: { set: All } = $props();
  const link = useLink(), still = new MediaQuery('(prefers-reduced-motion: reduce)');
  const run: Attachment<HTMLElement> = (node) => {
    const canvas = node.querySelector('canvas')!, probe = node.querySelector<HTMLElement>('.probe')!, frame = node.closest('.coastal-frame')!;
    const sketch = new Sketch(canvas.getContext('2d')!, untrack(() => inksAt(probe))), ledges = watchLedges(frame, node, sketch);
    $effect(() => { sketch.set = $state.snapshot(set) as All; });
    let passed = 0, turn = false;
    const stop = link.glide((dt) => { passed += dt; turn = !turn; probe.style.width = turn ? '1px' : '0'; return true; });
    const quiet = resized(() => {
      if (!passed || !canvas.clientWidth || !sketch.set) return;
      sketch.width = canvas.clientWidth; sketch.height = canvas.clientHeight;
      const covers = ledges.read(), seconds = performance.now() / 1000;
      sketch.step(Math.min(passed, 0.1), (wind) => blown({ ...air, wind }, seconds).wind);
      passed = 0;
      sketch.draw([...sketch.ledges.values()].filter(({ layer, box, share }) => layer === PAGE && share && box.width), covers, Math.min(devicePixelRatio, 2));
    }, probe);
    let last: PointerEvent | undefined;
    const move = (event: PointerEvent) => { const time = last ? (event.timeStamp - last.timeStamp) / 1000 : 0; if (last && sketch.set && time > 0 && time < 0.1) sketch.move(event.clientX, event.clientY, (event.clientX - last.clientX) / time, (event.clientY - last.clientY) / time); last = event; };
    const out = () => { last = undefined; sketch.leave(); }, all = document.documentElement;
    addEventListener('pointermove', move, { passive: true }); all.addEventListener('pointerleave', out);
    return () => { stop(); quiet(); ledges.stop(); removeEventListener('pointermove', move); all.removeEventListener('pointerleave', out); };
  };
</script>

{#if !still.current}<div class="sketches" data-lg-ignore aria-hidden="true" {@attach run}><canvas></canvas><span class="probe"></span></div>{/if}

<style>
  .sketches { position: absolute; inset: 0; overflow: clip; pointer-events: none; visibility: hidden; }
  canvas { display: block; width: 100%; height: 100%; visibility: visible; }
  .probe { position: absolute; }
</style>
