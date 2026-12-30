<!--
  A storm over the page: dark clouds along the top, lightning behind the page, and rain in the wind it brings. No two bolts are the same, and some only light up the clouds. Each one lights the page for a moment, and the edges of cards and glass catch it.
  It never flickers: a strike is two soft swells of light, and the next comes seconds later. The glass never sees it and never redraws for it.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { MediaQuery } from 'svelte/reactivity';
  import { useLink } from '../materials/linked.svelte';
  import { cssRgba } from '../materials/liquid-glass/vendor/core/color';
  import { resized } from '../materials/resized';
  import { air } from './air.svelte';
  import { inksAt, type EffectInk } from './inks';
  import { PAGE, watchLedges } from './ledges';
  import { lit } from './lit';
  import type { Rgb } from './loose';
  import { blown, effectSettings, fit } from './settings';
  import { lightOf, Storm } from './storm';
  import { stormCard } from './storm-card';
  import Weather from './Weather.svelte';
  let { rain = 90, clouds = 65, often = 50, bright = 60, gale = 50, colours = ['blue'], wind, shown = true }: {
    /** How much it rains, from 0 to 100. */
    rain?: number;
    /** How low the clouds hang and how dark they are, from 0 to 100. */
    clouds?: number;
    /** How often it strikes, from 0 to 100. At 0 it never does. */
    often?: number;
    /** How bright a strike is, from 0 to 100. */
    bright?: number;
    /** How much wind it brings, on top of the wind there is, from 0 to 100. All effects feel it. */
    gale?: number;
    /** What the lightning glows in. With more than one, each strike takes one of them. */
    colours?: readonly EffectInk[];
    /** The wind it alone is in, from -100 to 100. Left out, it is in the air all effects share. */
    wind?: number;
    /** Lets it come up and move on. Gone, it costs nothing. */
    shown?: boolean;
  } = $props();
  const set = effectSettings.storm, link = useLink(), still = new MediaQuery('(prefers-reduced-motion: reduce)');
  const lasts = $derived(shown && clouds + often * bright > 0);
  let made = $state(false);
  $effect(() => { if (lasts) made = true; });
  $effect(() => { air.gale = shown && !still.current ? fit(set.gale, gale) / 100 : 0; return () => { air.gale = 0; }; });

  const css = ([red, green, blue]: Rgb) => cssRgba([red, green, blue, 1]);
  const run: Attachment<HTMLElement> = (node) => {
    const canvas = node.querySelector('canvas')!, probe = node.querySelector<HTMLElement>('.probe')!, frame = node.closest('.coastal-frame');
    const inks = untrack(() => inksAt(probe)), ground = getComputedStyle(probe).backgroundColor.match(/[\d.]+/g)!.slice(0, 3).map((part) => Number(part) / 255) as unknown as Rgb;
    const card = stormCard(canvas, inks, ground);
    if (!card || !frame) return;
    const storm = new Storm(), ledges = watchLedges(frame, node, storm), edges = lit();
    $effect(() => { storm.clouds = fit(set.clouds, clouds) / 100; storm.often = fit(set.often, often) / 100; storm.bright = fit(set.bright, bright) / 100; storm.colours = colours; });
    $effect(() => storm.come(lasts));
    let passed = 0, turn = false;
    // Everything else that moves takes its step first, see `Weather`.
    const stop = link.glide((dt) => { passed += dt; turn = !turn; probe.style.width = turn ? '1px' : '0'; return true; });
    const quiet = resized(() => {
      if (!passed || !canvas.clientWidth) return;
      storm.width = canvas.clientWidth; storm.height = canvas.clientHeight;
      const covers = ledges.read().filter(({ shows }) => !shows);
      Object.assign(storm, blown(wind === undefined ? air : { ...air, wind }, performance.now() / 1000));
      storm.step(passed);
      passed = 0;
      for (const strike of storm.strikes) if (!strike.lit) {
        strike.lit = true;
        edges.shine({ x: strike.x, y: strike.y, reach: 1.1 * Math.max(storm.width, storm.height), ink: css(inks[strike.ink]), bright: () => (strike.age ? Math.max(lightOf(strike), 0.001) * Number(strike.age < 1.8) : 0.001) }, storm.ledges as Map<HTMLElement, never>, storm);
      }
      edges.step();
      const page = [...storm.ledges.values()].filter(({ layer, box, share }) => layer === PAGE && share && box.width && box.y < storm.height && box.y + box.height > 0 && box.x < storm.width && box.x + box.width > 0).map((ledge) => ({ ...ledge, share: 1 }));
      card.draw(storm, page, covers, Math.min(devicePixelRatio, 2));
      if (storm.gone) made = false;
    }, probe);
    return () => { stop(); quiet(); edges.stop(); ledges.stop(); card.stop(); };
  };
</script>

{#if made && !still.current}<div class="storm" data-lg-ignore aria-hidden="true" {@attach run}><canvas></canvas><span class="probe"></span></div>{/if}
<Weather kind="rain" strength={rain} pours {shown} />

<style>
  .storm { position: absolute; inset: 0; overflow: clip; pointer-events: none; visibility: hidden; }
  canvas { display: block; width: 100%; height: 100%; visibility: visible; }
  .probe { position: absolute; background: var(--canvas); }
</style>
