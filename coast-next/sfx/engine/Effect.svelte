<!--
  Any effect that falls and lies: a `matter` for what it does and a `look` for how it is painted, see `matter.ts` and `look.ts`. `snow/` is one.
  It finds what stands on the page the way the kit's own effects do.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { MediaQuery } from 'svelte/reactivity';
  import { PAGE, watchLedges } from '../../../coastal/effects/ledges';
  import { useAside } from '../../../coastal/layout/aside.svelte';
  import { useLink } from '../../../coastal/materials/linked.svelte';
  import { resized } from '../../../coastal/materials/resized';
  import { Falls } from './falls';
  import { onScreen, type Look } from './look';
  import type { Matter, Settings } from './matter';
  import { standing } from './standing';
  let { matter, look, set }: { matter: Matter; look: Look; set: Settings } = $props();
  const link = useLink(), aside = useAside(), still = new MediaQuery('(prefers-reduced-motion: reduce)');
  const run: Attachment<HTMLElement> = (node) => {
    const canvas = node.querySelector('canvas')!, probe = node.querySelector<HTMLElement>('.probe')!, screen = onScreen(canvas, look), page = standing(look);
    if (!screen) return;
    const falls = new Falls(matter, untrack(() => $state.snapshot(set))), ledges = watchLedges(node.closest('.coastal-frame')!, node, falls);
    $effect(() => { falls.set = $state.snapshot(set); });
    // Everything else that moves takes its step first. Sizes are told of after that, so one that changes with every picture is the sign.
    let passed = 0, turn = false;
    const stop = link.glide((dt) => { passed += dt; turn = !turn; probe.style.width = turn ? '1px' : '0'; return true; });
    const quiet = resized(() => {
      const { clientWidth: width, clientHeight: height } = canvas;
      if (!passed || !width) return;
      falls.width = width; falls.height = height;
      const covers = ledges.read(), density = Math.min(devicePixelRatio, 2), all = [...falls.ledges.values()];
      falls.step(passed); passed = 0;
      page?.draw(falls, ledges.page(), density);
      screen.draw(falls, all.filter(({ layer }) => layer === PAGE), all.filter(({ layer }) => layer !== PAGE), covers, density);
    }, probe);
    let last: PointerEvent | undefined;
    const move = (event: PointerEvent) => {
      const time = last ? (event.timeStamp - last.timeStamp) / 1000 : 0;
      if (last && time > 0 && time < 0.1 && !aside.over) falls.stir(event.clientX, event.clientY, (event.clientX - last.clientX) / time, (event.clientY - last.clientY) / time);
      last = event;
    };
    addEventListener('pointermove', move, { passive: true });
    return () => { stop(); quiet(); ledges.stop(); page?.stop(); screen.stop(); removeEventListener('pointermove', move); };
  };
</script>

{#if !still.current}<div class="effect" data-lg-ignore aria-hidden="true" {@attach run}><canvas></canvas><span class="probe"></span></div>{/if}

<style>
  .effect { position: absolute; inset: 0; overflow: clip; pointer-events: none; visibility: hidden; }
  canvas { display: block; width: 100%; height: 100%; visibility: visible; }
  .probe { position: absolute; }
  :global(.coastal-settled) { position: absolute; max-width: none; pointer-events: none; }
</style>
