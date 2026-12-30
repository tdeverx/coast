<!--
  Rain or snow over the page. It lands on whatever has a body: snow comes to lie on it, rain splashes, runs down and drips.
  What is far away falls behind the cards, and all of it goes behind glass. It falls in front of the blur a side stands on. The glass never sees what falls and never redraws for it.
-->
<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import { MediaQuery } from 'svelte/reactivity';
  import { watchLedges, PAGE } from './ledges';
  import { useAside } from '../layout/aside.svelte';
  import { useLink } from '../materials/linked.svelte';
  import { Marks } from './marks';
  import { resized } from '../materials/resized';
  import { air } from './air.svelte';
  import { blown, effectSettings, fit } from './settings';
  import { settled } from './settled';
  import { Weather, type WeatherKind } from './weather';
  import { weatherCard } from './weather-card';
  let { kind, strength = 65, size = 100, settles = 100, pours = false, wind, reacts = true, shown = true }: {
    kind: WeatherKind;
    /** How much of it there is, from 0 to 100. */
    strength?: number;
    /** How large a flake or a drop is, from 50 to 150. */
    size?: number;
    /** How much of it stays on what it lands on, from 0 to 100. */
    settles?: number;
    /** A downpour: twice as much rain, and faster. */
    pours?: boolean;
    /** The wind it alone is in, from -100 to 100. Left out, it is in the air all effects share. */
    wind?: number;
    /** A pointer stirs it. */
    reacts?: boolean;
    /** Lets it come and go. Gone, it costs nothing. */
    shown?: boolean;
  } = $props();
  const link = useLink(), aside = useAside(), still = new MediaQuery('(prefers-reduced-motion: reduce)');
  const falls = $derived(shown && strength > 0);
  // It exists from the first time it falls until it is gone again.
  let made = $state(false);
  $effect(() => { if (falls) made = true; });

  const run: Attachment<HTMLElement> = (node) => {
    const canvas = node.querySelector('canvas')!, probe = node.querySelector<HTMLElement>('.probe')!;
    const card = weatherCard(canvas), frame = node.closest('.coastal-frame');
    if (!card || !frame) return;
    const style = getComputedStyle(node), token = (name: string) => parseFloat(style.getPropertyValue(`--${name}`));
    const paint = (colour: string) => colour.match(/[\d.]+/g)!.slice(0, 3).map((part) => Number(part) / 255) as [number, number, number];
    const ink = paint(style.color), ground = paint(getComputedStyle(probe).backgroundColor);
    const weather = new Weather({ line: token('size-line'), tight: token('space-tight'), nest: token('space-nest'), gap: token('space-gap') });
    const ledges = watchLedges(frame, node, weather), marks = new Marks(), lying = settled(weather, style.color, getComputedStyle(probe).backgroundColor);
    $effect(() => { weather.kind = kind; weather.pours = pours; const set = effectSettings[kind]; weather.strength = fit(set.strength, strength) / 100; weather.size = fit(set.size, size) / 100; weather.settles = fit(set.settles, settles) / 100; });
    $effect(() => weather.come(falls));

    // Everything else that moves takes its step first, whenever it asked for one. Only then is it known where things are.
    // The browser tells of sizes after all of that and before the screen shows it, so one that changes with every picture is the sign.
    let passed = 0, turn = false;
    const stop = link.glide((dt) => { passed += dt; turn = !turn; probe.style.width = turn ? '1px' : '0'; return true; });
    const quiet = resized(() => {
      const { clientWidth: width, clientHeight: height } = canvas;
      if (!passed || !width) return;
      weather.width = width; weather.height = height;
      const covers = ledges.read();
      Object.assign(weather, blown(wind === undefined ? air : { ...air, wind }, performance.now() / 1000));
      weather.step(passed);
      passed = 0;
      marks.draw(weather, covers, PAGE);
      const density = Math.min(devicePixelRatio, 2);
      lying.draw(ledges.page(), covers, density);
      card.draw(marks, width, height, density, ink, ground);
      if (weather.gone) made = false;
    }, probe);
    let last: PointerEvent | undefined;
    const move = (event: PointerEvent) => {
      const time = last ? (event.timeStamp - last.timeStamp) / 1000 : 0;
      // While a side is open the page stands still, and so does what lies on it: a pointer brushes nothing off. Beside its `Rail` the page is in use.
      if (last && time > 0 && time < 0.1 && reacts && !aside.near) weather.stir(event.clientX, event.clientY, (event.clientX - last.clientX) / time, (event.clientY - last.clientY) / time);
      last = event;
    };
    addEventListener('pointermove', move, { passive: true });
    return () => { stop(); quiet(); lying.stop(); ledges.stop(); card.stop(); removeEventListener('pointermove', move); };
  };
</script>

{#if made && !still.current}<div class="weather" data-lg-ignore aria-hidden="true" {@attach run}><canvas></canvas><span class="probe"></span></div>{/if}

<style>
  .weather { position: absolute; inset: 0; overflow: clip; pointer-events: none; visibility: hidden; color: var(--ink); }
  canvas { display: block; width: 100%; height: 100%; visibility: visible; }
  /* It has no height, so its colour is only there to be read. On what fills the screen Safari on a phone paints it, hidden or not. */
  /* On what it lies on, wherever in the page that is. See `settled.ts`. */
  :global(.coastal-settled) { position: absolute; max-width: none; pointer-events: none; }
  .probe { position: absolute; background: var(--canvas); }
</style>
