<!--
  Fireworks far behind the page. They burst behind the cards and the glass, light up the edges of what stands near, and let a few sparks fall that jump off whatever they land on.
  Between one few and the next nothing is drawn at all. The glass never sees them and never redraws for them.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { MediaQuery } from 'svelte/reactivity';
  import { useLink } from '../materials/linked.svelte';
  import { cssRgba } from '../materials/liquid-glass/vendor/core/color';
  import { resized } from '../materials/resized';
  import { fireworkInks, Fireworks, inksOf, kinds as kindsOf, lightOf, type FireworkInk, type FireworkKind } from './fireworks';
  import { fireworksCard, type Rgb } from './fireworks-card';
  import { PAGE, watchLedges } from './ledges';
  import { lit } from './lit';
  import { air } from './air.svelte';
  import { blown, effectSettings, fit } from './settings';
  const every = Object.keys(kindsOf) as FireworkKind[];
  let { strength = 65, often = 65, size = 100, sparks = 100, colours = fireworkInks, kinds = every, shown = true }: {
    /** How many go up close after each other, from 0 to 100. */
    strength?: number;
    /** How soon the next few come, from 0 to 100. */
    often?: number;
    /** How large they are, from 50 to 150. */
    size?: number;
    /** How many loose sparks come down and jump off things, from 0 to 200. */
    sparks?: number;
    /** What they burn in, for a date that has colours of its own. All of them if left out. */
    colours?: readonly FireworkInk[];
    /** Which kinds of it go up: `willow`, `peony`, `ring`, `palm`, `crackle`. */
    kinds?: readonly FireworkKind[];
    /** Lets them come and go. What is in the air burns out first. Gone, it costs nothing. */
    shown?: boolean;
  } = $props();
  const link = useLink(), still = new MediaQuery('(prefers-reduced-motion: reduce)');
  const burns = $derived(shown && strength > 0);
  let made = $state(false);
  $effect(() => { if (burns) made = true; });

  const part = (colour: readonly number[]) => colour.map((one) => one / 255) as unknown as Rgb;
  const css = ([red = 0, green = 0, blue = 0]: readonly number[]) => cssRgba([red / 255, green / 255, blue / 255, 1]);
  const run: Attachment<HTMLElement> = (node) => {
    const canvas = node.querySelector('canvas')!, probe = node.querySelector<HTMLElement>('.probe')!, frame = node.closest('.coastal-frame');
    // The colours of the page itself, as the card and the edges take them. 
    const read = (name: string) => { probe.style.color = `var(--${name})`; return getComputedStyle(probe).color.match(/[\d.]+/g)!.slice(0, 3).map(Number); };
    const all = inksOf({ ink: read('ink'), warning: read('warning'), accent: read('accent'), success: read('success'), danger: read('danger') });
    const each = <To,>(make: (colour: readonly number[]) => To) => Object.fromEntries(fireworkInks.map((ink) => [ink, make(all[ink])])) as Record<FireworkInk, To>;
    const card = fireworksCard(canvas, { ...each(part), hot: part(all.silver) }), inks = each(css);
    if (!card || !frame) return;
    const show = new Fireworks(), ledges = watchLedges(frame, node, show), edges = lit();
    let passed = 0, turn = false, on = untrack(() => burns), stop = () => {}, wait: ReturnType<typeof setTimeout> | undefined;
    const go = () => {
      wait = undefined;
      show.width = canvas.clientWidth; show.height = canvas.clientHeight;
      Object.assign(show, blown(air, performance.now() / 1000));
      show.volley();
      // Everything else that moves takes its step first, see `Weather`.
      stop = link.glide((dt) => { passed += dt; turn = !turn; probe.style.width = turn ? '1px' : '0'; return !show.dark; });
    };
    const quiet = resized(() => {
      if (!passed || !canvas.clientWidth) return;
      show.width = canvas.clientWidth; show.height = canvas.clientHeight;
      const covers = ledges.read().filter(({ shows }) => !shows);
      Object.assign(show, blown(air, performance.now() / 1000));
      show.step(passed);
      passed = 0;
      for (const shell of show.shells) if (shell.age >= 0 && !shell.lit) {
        shell.lit = true;
        edges.shine({ x: shell.x, y: shell.y, reach: 3.4 * shell.radius, ink: inks[shell.ink], bright: () => lightOf(shell) }, show.ledges as Map<HTMLElement, never>, show);
      }
      edges.step();
      const page = [...show.ledges.values()].filter(({ layer, box, share }) => layer === PAGE && share && box.width && box.y < show.height && box.y + box.height > 0 && box.x < show.width && box.x + box.width > 0).map((ledge) => ({ ...ledge, share: 1 }));
      card.draw(show, page, covers, Math.min(devicePixelRatio, 2));
      if (!show.dark) return;
      // Stopped here and not a picture later, or that one would ask for the next few a second time. Two at once turn the probe there and back, and everything stands still.
      stop();
      edges.stop();
      if (on) wait ??= setTimeout(go, show.pause * 1000); else made = false;
    }, probe);
    $effect(() => { 
      const set = effectSettings.fireworks;
      show.strength = fit(set.strength, strength) / 100; show.often = fit(set.often, often) / 100; show.size = fit(set.size, size) / 100; show.much = fit(set.sparks, sparks) / 100;
      show.colours = colours; show.kinds = kinds;
    });
    $effect(() => { on = burns; if (!on && wait) { clearTimeout(wait); wait = undefined; made = false; } });
    untrack(go);
    return () => { clearTimeout(wait); stop(); quiet(); edges.stop(); ledges.stop(); card.stop(); };
  };
</script>

{#if made && !still.current}<div class="fireworks" data-lg-ignore aria-hidden="true" {@attach run}><canvas></canvas><span class="probe"></span></div>{/if}

<style>
  .fireworks { position: absolute; inset: 0; overflow: clip; pointer-events: none; visibility: hidden; }
  canvas { display: block; width: 100%; height: 100%; visibility: visible; }
  .probe { position: absolute; }
  /* Only the rim of it, as wide as a line. See `lit.ts`. */
  :global(.coastal-lit) { position: absolute; inset: 0; box-sizing: border-box; padding: var(--size-line); pointer-events: none; will-change: opacity; mask: linear-gradient(var(--canvas) 0 0) content-box exclude, linear-gradient(var(--canvas) 0 0); }
</style>
