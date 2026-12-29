<!--
  A place many titles belong to, as one thing to open: a world in its own colour with its titles going round it, two worlds where they meet, or a network or a studio as a wall of what it has made, seen through its logo.
  It answers like a `Card`, and the rest of its row steps back.
-->
<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import { useAnswer } from '../materials/answer.svelte';
  import { useColours } from '../materials/colours.svelte';
  import { grey } from '../materials/grey';
  import { useLink, useMotion } from '../materials/linked.svelte';
  import { useMaterialScene } from '../materials/liquid-glass/scene-context';
  import { nearScreen } from '../materials/near';
  import { resized } from '../materials/resized';
  import { drawnOn, wall, type Drawing } from './leaning';
  import Look from './Look.svelte';
  import Plane from '../materials/Plane.svelte';
  import { useNearby } from './nearby.svelte';
  import { gone } from './gone';
  import { ball, window as windowIn, type Sign } from './signs';
  import { planet } from './worlds';
  import Named from './Named.svelte';
  let { name, line, logo, arts, more, as = 'planet', onclick }: {
    /** Of the world or the network, or of the title two worlds meet in. */
    name: string;
    line?: string;
    /** Its name as a picture, for all but a `meet`. A world takes its colour from it when it has a strong one, or else from the first picture. Without it the name is written. */
    logo?: string;
    /** For a `planet` the wide picture of the world and then its posters, for a `meet` the title and then a wide picture of each world, for a `wall` six posters. */
    arts: string[];
    /** More posters for all but a `meet`, asked for once it is pointed at. Without it, it goes on with the ones it has. */
    more?: () => Promise<string[]>;
    /** `planet`: a ball in the colour of the world, with its logo inside. Its titles are in orbit, before it and then behind it. Every planet has an orbit of its own, another one each time. `wall`: through its logo. Pointed at, one goes in through a letter and the wall scrolls for as long as that lasts, with any of its posters coming in. */
    as?: 'planet' | 'meet' | 'wall';
    onclick?: () => void;
  } = $props();
  const link = useLink(), { share } = useMotion(), scene = useMaterialScene(), answer = useAnswer(() => true, () => false), here = useNearby(undefined);
  const near = $derived(here.near), aside = $derived(here.aside), held = $derived(answer.steps > 2);
  /** How much there is of what stands on the wall, and whether that still changes. */
  let named = 1;
  const settled = () => pace <= 0 && (as !== 'wall' || named === 1);
  /** How fast it scrolls right now, as a share: it starts and stops softly, and stays where it came to. */
  let pace = 0, moving: { on: (dt: number, share: number) => void; draw: () => void } | undefined, further = () => {};
  const drawings: Record<'planet' | 'wall', () => Drawing> = { planet, wall: () => wall };
  const drawn: Attachment<HTMLElement> = (body) => {
    // Only those of the drawing. The glass has one of its own in here.
    const canvases = [...body.querySelectorAll<HTMLCanvasElement>('canvas[data-part]')], canvas = canvases[0];
    if (as === 'meet' || !canvas) return;
    under = canvases.filter(({ dataset }) => dataset.part !== 'before');
    const all = arts, style = getComputedStyle(canvas), sign: Sign = { name, font: style.font, spacing: style.letterSpacing }, inks = [style.getPropertyValue('--canvas').trim(), style.getPropertyValue('--ink').trim()] as const;
    let sheet: ReturnType<typeof windowIn> | undefined, round: ReturnType<typeof ball> | undefined;
    const begins = () => { sheet = windowIn(sign, ...inks); round = undefined; };
    begins();
    const one = drawnOn(link, canvases, { gap: parseFloat(style.columnGap), corner: parseFloat(style.getPropertyValue('--radius')) / 2, sharp: Math.min(2, devicePixelRatio) }, drawings[as](), () => much, (frame) => {
      if (as === 'wall') { sheet?.(frame, named); } else if (frame.part === 'world') (round ??= ball(sign, frame.picture(0)))(frame);
    });
    let there = true, asked = false, size = () => {};
    const load = (art: string, at: number, asks = true) => {
      const picture = new Image();
      if (asks) picture.crossOrigin = 'anonymous';
      picture.onload = () => { if (!there) return; if (!asks) shut = true; if (!at) round = undefined; one.has(at, picture); };
      // It may be there and only not let itself be read: then it is drawn, and no glass comes over the wall.
      picture.onerror = () => { if (there && asks && new URL(art, location.href).origin !== location.origin) load(art, at, false); };
      picture.src = art;
    };
    one.begin(all.length);
    const sight = nearScreen(canvas, (is) => {
      if (!is) return;
      sight();
      if (logo) { const picture = new Image(); picture.crossOrigin = 'anonymous'; picture.onload = () => { if (!there) return; sign.logo = picture; begins(); one.draw(); }; picture.src = logo; }
      all.forEach((art, at) => load(art, at));
      size = resized(one.draw, canvas);
    });
    moving = one;
    void document.fonts.ready.then(() => { if (there) { begins(); one.draw(); } });
    further = () => {
      if (asked || !more) return;
      asked = true;
      void more().then((others) => { if (there) others.filter((art) => !all.includes(art)).forEach((art, i) => load(art, all.length + i)); }, () => { asked = false; });
    };
    return () => { there = false; one.end(); under = []; moving = undefined; further = () => {}; sight(); size(); };
  };
  // It is drawn once for every picture of the screen, by nobody else: while someone points at it, and a moment after until it has come to rest.
  let scrolls = false, rest = () => {};
  /** How much of its colours is there. Those of a planet go round outside of its `Look`, so the whole of it has them. */
  let much = 0;
  const colours = useColours(() => near, (now) => { much = now; if (!scrolls) moving?.draw(); });
  $effect(() => {
    if (as === 'meet' || !near || link.still) return;
    further();
    if (scrolls) return;
    scrolls = true;
    rest = link.glide((dt) => { moving?.on(Math.min(dt, 0.1), pace); return (scrolls = near || !settled()); }); // by hand: after a pause it does not jump
  });
  $effect(() => () => rest());
  $effect(() => { void grey.on; moving?.draw(); });
  let under = $state.raw<HTMLCanvasElement[]>([]), shut = $state(false);
  /** There is glass over it, also while that goes. Without this it would have to read a wall that still moves anew each time. */
  let covered = $state(false);
  $effect(() => { if (near) covered = true; });
  const onclear = () => { covered = false; };
  // The glass over it looks at all that is under it, and only while there is any.
  $effect(() => { if (!covered || shut) return; const all = under.map((canvas) => scene?.()?.addSource(canvas)); return () => { for (const stop of all) stop?.(); }; });
</script>

{#snippet picture(art: string | undefined)}{#if art}<img data-cover="out" src={art} alt="" draggable="false" onerror={gone} />{/if}{/snippet}

<div class="world" data-as={as} {@attach here.watch} {@attach colours} {@attach share('--near', () => near, 'push')} {@attach share('--slid', () => near, 'push', { hear: (now) => { pace = Math.max(0, now); } })} {@attach share('--aside', () => aside, 'refocus')}>
  <div class="body" {@attach drawn} {@attach share('--named', () => as === 'wall' && !near, 'push', { hear: (now) => { named = Math.min(1, Math.max(0, now)); if (!scrolls) moving?.draw(); } })}>
    {#if as === 'planet'}
      <canvas class="round-it" data-part="behind"></canvas>
      <span class="core"><Look shape="circle" near={near && !shut} {held} {aside} {onclear}><span class="round"><canvas data-part="world"></canvas></span></Look></span>
      <Plane><canvas class="round-it" data-part="before"></canvas></Plane>
    {:else if as === 'meet'}
      <!-- Each world is a round, and what both of them cover is the title. -->
      <span class="round one">{@render picture(arts[1])}<i></i></span><span class="round two">{@render picture(arts[2])}<i></i></span>
      <span class="round one lens"><span class="round over"><span class="both">{@render picture(arts[0])}</span></span></span>
    {:else}
      <Look shape="wide" near={near && !shut} {held} {aside} {onclear}><span class="wall" data-corner><canvas data-part="wall"></canvas></span></Look>
    {/if}
    <button class="hit" data-hit class:circle={as === 'planet'} type="button" data-corner aria-label={[name, line].filter(Boolean).join(', ')} {onclick} {@attach answer.watch}></button>
  </div>
  <Named {name} {line} under center={as !== 'wall'} />
</div>

<style>
  .world { --near: 0; --aside: 0; --tall: var(--outer-card, var(--size-card)); display: grid; gap: var(--space-nest); }
  .body { position: relative; height: var(--tall); width: max-content; }
  .hit { --corner: var(--radius); --side: var(--tall); }
  .hit.circle { border-radius: var(--radius-round); }
  .round { position: relative; display: block; width: 100%; height: 100%; border-radius: var(--radius-round); overflow: hidden; }
  i { position: absolute; inset: 0; background: color-mix(in srgb, var(--canvas) calc(var(--aside) * var(--opacity-shade)), transparent); }

  /* The planet stands in the middle, and its titles go past it on both sides. by hand: how wide that is */
  [data-as='planet'] { --tall: min(var(--outer-card, var(--size-card)), calc(var(--width-page) / 1.55)); } /* by hand: as said above, and never wider than the page */
  /* It is as high as the planet, so what is above and below stands as near as it does to a card. The orbit goes on past that, over the name too. */
  [data-as='planet'] > .body { width: calc(var(--tall) * 1.55); height: calc(var(--tall) * 0.66); } /* by hand: as said above, and the size of the planet */
  .core { --outer-card: calc(var(--tall) * 0.66); position: absolute; top: 0; left: calc((var(--tall) * 1.55 - var(--outer-card)) / 2); } /* by hand: as said above */
  .core .round { width: var(--outer-card); height: var(--outer-card); }
  .round-it { position: absolute; top: calc(var(--tall) * -0.17); left: 0; height: var(--tall); --seen: color-mix(in srgb, var(--canvas) calc(100% - var(--aside) * var(--opacity-shade)), transparent); mask-image: linear-gradient(var(--seen), var(--seen)); pointer-events: none; } /* by hand: half of what is past the planet is above it */

  /* Pointed at, the two come closer, so there is more of what they share. by hand: how far they stand apart */
  [data-as='meet'] > .body { --off: calc(var(--tall) * (0.52 - 0.3 * var(--near))); width: calc(var(--tall) * 1.6); } /* by hand: as said above */
  .one, .two { position: absolute; top: 0; left: calc((100% - var(--tall) - var(--off)) / 2); width: var(--tall); height: var(--tall); }
  .two { left: calc((100% - var(--tall) + var(--off)) / 2); }
  .lens > .over { position: absolute; left: var(--off); width: var(--tall); height: var(--tall); }
  .both { position: absolute; top: 0; left: calc(-1 * var(--off) / 2); width: 100%; height: 100%; }

  /* A wall of posters, leaning. Its name is drawn on it, so the glass over it sees the whole of it. */
  [data-as='wall'] { --tall: calc(var(--outer-card, var(--size-card)) * 0.66); } /* by hand: lower than a card, so a place is not taken for a title */
  [data-as='wall'] > .body { --outer-card: var(--tall); }
  .wall { --corner: var(--radius); --side: var(--tall); position: relative; display: block; width: calc(var(--tall) * 3); height: var(--tall); max-width: var(--width-page); overflow: hidden; } /* by hand: three times as wide as it is high */
  canvas { font: var(--text-title); letter-spacing: var(--tracking-tight); display: block; width: 100%; height: 100%; column-gap: var(--space-nest); }
</style>
