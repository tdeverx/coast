<!-- The effects over the page that the kit does not have yet: what they do is in `sketch.ts`, how they look in `paint.ts`. It finds what stands on the page the way the kit's own effects do. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { MediaQuery } from 'svelte/reactivity';
  import { air } from '../../coastal';
  import { inksAt } from '../../coastal/effects/inks';
  import { PAGE, watchLedges } from '../../coastal/effects/ledges';
  import { onCard } from '../../coastal/effects/loose';
  import { blown } from '../../coastal/effects/settings';
  import { useLink } from '../../coastal/materials/linked.svelte';
  import { resized } from '../../coastal/materials/resized';
  import type { All } from './layers';
  import { painter } from './paint';
  import { Sketch } from './sketch';
  let { set }: { set: All } = $props();
  const link = useLink(), still = new MediaQuery('(prefers-reduced-motion: reduce)');
  const run: Attachment<HTMLElement> = (node) => {
    const canvas = node.querySelector('canvas')!, probe = node.querySelector<HTMLElement>('.probe')!, frame = node.closest('.coastal-frame')!;
    const gl = canvas.getContext('webgl2');
    if (!gl) return;
    const inks = untrack(() => inksAt(probe)), sketch = new Sketch(), arts = new WeakMap<HTMLElement, HTMLImageElement | null>();
    let paint = painter(gl, inks), clean = false;
    const card = onCard(canvas, gl, () => (paint = painter(gl, inks))), ledges = watchLedges(frame, node, sketch);
    $effect(() => { sketch.set = $state.snapshot(set) as All; });
    let passed = 0, turn = false;
    const stop = link.glide((dt) => { passed += dt; turn = !turn; probe.style.width = turn ? '1px' : '0'; return true; });
    const quiet = resized(() => {
      if (!passed || !canvas.clientWidth || !sketch.set) return;
      sketch.width = canvas.clientWidth; sketch.height = canvas.clientHeight;
      const dt = Math.min(passed, 0.1), seconds = performance.now() / 1000;
      passed = 0;
      // With nothing on it costs nothing, also not to look where things are.
      if (sketch.idle) { if (!clean) paint.clear(); clean = true; return; }
      clean = false;
      const covers = ledges.read(), page = new Map([...ledges.page()].map(({ node, ledge }) => [ledge, node]));
      sketch.step(dt, (wind) => blown({ ...air, wind }, seconds).wind);
      paint.draw(sketch, [...sketch.ledges.values()].map((ledge) => {
        const node = page.get(ledge);
        let art = node && arts.get(node);
        if (node && art === undefined) arts.set(node, (art = node.querySelector('img') ?? null));
        return { ledge, page: ledge.layer === PAGE, art: art ?? undefined };
      }), covers, Math.min(devicePixelRatio, 2));
    }, probe);
    let last: PointerEvent | undefined;
    const move = (event: PointerEvent) => { const time = last ? (event.timeStamp - last.timeStamp) / 1000 : 0; if (last && sketch.set && time > 0 && time < 0.1) sketch.move(event.clientX, event.clientY, (event.clientX - last.clientX) / time, (event.clientY - last.clientY) / time); last = event; };
    const out = () => { last = undefined; sketch.leave(); }, all = document.documentElement;
    addEventListener('pointermove', move, { passive: true }); all.addEventListener('pointerleave', out);
    return () => { stop(); quiet(); ledges.stop(); card.stop(); removeEventListener('pointermove', move); all.removeEventListener('pointerleave', out); };
  };
</script>

{#if !still.current}<div class="sketches" data-lg-ignore aria-hidden="true" {@attach run}><canvas></canvas><span class="probe"></span></div>{/if}

<style>
  .sketches { position: absolute; inset: 0; overflow: clip; pointer-events: none; visibility: hidden; }
  canvas { display: block; width: 100%; height: 100%; visibility: visible; }
  .probe { position: absolute; }
</style>
