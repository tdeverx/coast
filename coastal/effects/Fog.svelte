<!--
  Fog over the page. It lies low and comes apart on its way up, drifts with the wind, and rests on the top edge of whatever stands on the page. It curls and swirls round a pointer that goes through it, and settles again.
  Glass is in front of it. The glass never sees it and never redraws for it.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { MediaQuery } from 'svelte/reactivity';
  import { useLink } from '../materials/linked.svelte';
  import { resized } from '../materials/resized';
  import { air } from './air.svelte';
  import { Fog } from './fog';
  import { fogCard } from './fog-card';
  import { inksAt, type EffectInk } from './inks';
  import { PAGE, watchLedges } from './ledges';
  import { blown, effectSettings, fit } from './settings';
  let { strength = 65, size = 100, height = 60, colours = ['silver'], wind, reacts = true, shown = true }: {
    /** How thick it is, from 0 to 100. */
    strength?: number;
    /** How large its banks are, from 50 to 150. */
    size?: number;
    /** How far up it stands, from 0 to 100. */
    height?: number;
    /** What it is made of. With more than one, each bank takes another. */
    colours?: readonly EffectInk[];
    /** The wind it alone is in, from -100 to 100. Left out, it is in the air all effects share. */
    wind?: number;
    /** A pointer stirs it. */
    reacts?: boolean;
    /** Lets it roll in and thin out. Gone, it costs nothing. */
    shown?: boolean;
  } = $props();
  const link = useLink(), still = new MediaQuery('(prefers-reduced-motion: reduce)');
  const lies = $derived(shown && strength > 0);
  let made = $state(false);
  $effect(() => { if (lies) made = true; });

  const run: Attachment<HTMLElement> = (node) => {
    const canvas = node.querySelector('canvas')!, probe = node.querySelector<HTMLElement>('.probe')!, frame = node.closest('.coastal-frame');
    const card = untrack(() => fogCard(canvas, inksAt(probe)));
    if (!card || !frame) return;
    const fog = new Fog(), ledges = watchLedges(frame, node, fog);
    $effect(() => {
      const set = effectSettings.fog;
      fog.strength = fit(set.strength, strength) / 100; fog.size = fit(set.size, size) / 100; fog.stands = fit(set.height, height) / 100; fog.colours = colours;
    });
    $effect(() => fog.come(lies));
    let passed = 0, turn = false;
    // Everything else that moves takes its step first, see `Weather`.
    const stop = link.glide((dt) => { passed += dt; turn = !turn; probe.style.width = turn ? '1px' : '0'; return true; });
    const quiet = resized(() => {
      if (!passed || !canvas.clientWidth) return;
      fog.width = canvas.clientWidth; fog.height = canvas.clientHeight;
      const covers = ledges.read().filter(({ shows }) => !shows);
      Object.assign(fog, blown(wind === undefined ? air : { ...air, wind }, performance.now() / 1000));
      const time = Math.min(passed, 0.1);
      fog.step(time);
      passed = 0;
      const page = [...fog.ledges.values()].filter(({ layer, box, share }) => layer === PAGE && share > 0.5 && box.width && box.y < fog.height + 40 && box.y + box.height > -40 && box.x < fog.width && box.x + box.width > 0);
      // Nothing in it is sharp but where glass takes it away, so one point for each px is enough, on a fine screen too.
      card.draw(fog, time, page, covers, 1);
      if (fog.gone) made = false;
    }, probe);
    let last: PointerEvent | undefined;
    const move = (event: PointerEvent) => {
      const time = last ? (event.timeStamp - last.timeStamp) / 1000 : 0;
      if (last && reacts && time > 0 && time < 0.1) fog.stir(last.clientX, last.clientY, event.clientX, event.clientY, (event.clientX - last.clientX) / time, (event.clientY - last.clientY) / time);
      last = event;
    };
    // Back in over another edge it would seem to have jumped across.
    const out = () => { last = undefined; }, all = document.documentElement;
    addEventListener('pointermove', move, { passive: true }); all.addEventListener('pointerleave', out);
    return () => { stop(); quiet(); ledges.stop(); card.stop(); removeEventListener('pointermove', move); all.removeEventListener('pointerleave', out); };
  };
</script>

{#if made && !still.current}<div class="fog" data-lg-ignore aria-hidden="true" {@attach run}><canvas></canvas><span class="probe"></span></div>{/if}

<style>
  .fog { position: absolute; inset: 0; overflow: clip; pointer-events: none; visibility: hidden; }
  canvas { display: block; width: 100%; height: 100%; visibility: visible; }
  .probe { position: absolute; }
</style>
