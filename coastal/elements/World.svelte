<!--
  A place many titles belong to, as one thing to open: a world with its titles going round it, two worlds where they meet, or a network or a studio as a wall of what it has made, seen through its name.
  It answers like a `Card`, and the rest of its row steps back.
-->
<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import { useAnswer } from '../materials/answer.svelte';
  import { useLink, useMotion } from '../materials/linked.svelte';
  import { useMaterialScene } from '../materials/liquid-glass/scene-context';
  import { nearScreen } from '../materials/near';
  import { resized } from '../materials/resized';
  import { drawnOn, wall, type Drawing } from './leaning';
  import Look from './Look.svelte';
  import Plane from '../materials/Plane.svelte';
  import { useNearby } from './nearby.svelte';
  import { gone } from './gone';
  import { circle, planet, wheels } from './worlds';
  import Text from './Text.svelte';
  let { name, line, arts, more, as = 'planet', onclick }: {
    /** Of the world or the network, or of the title two worlds meet in. */
    name: string;
    line?: string;
    /** For a `planet`, a `circle` or `wheels` the wide picture of the world and then its posters, for a `meet` the title and then a wide picture of each world, for a `wall` six posters. */
    arts: string[];
    /** More posters for all but a `meet`, asked for once it is pointed at. Without it, it goes on with the ones it has. */
    more?: () => Promise<string[]>;
    /** `planet`: the world turns, and its titles are in orbit, before it and then behind it. Every planet has an orbit of its own, another one each time. `circle`: they go round its name. `wheels`: they turn past each other behind its name. `wall`: through the letters of its name. Pointed at, the name goes and the wall scrolls for as long as that lasts, with any of its posters coming in. */
    as?: 'planet' | 'circle' | 'wheels' | 'meet' | 'wall';
    onclick?: () => void;
  } = $props();
  const link = useLink(), { share, fade } = useMotion(), scene = useMaterialScene(), answer = useAnswer(() => true, () => false), here = useNearby(undefined);
  const near = $derived(here.near), aside = $derived(here.aside), held = $derived(answer.steps > 2);
  const id = $props.id();
  /** by hand: a name is as wide as the wall less a gap on both sides, and a short one no more than twice as large as a title */
  const WIDE = 160, HIGH = 90, ROOM = 136, MOST = 2;
  let long = $state(0);
  const much = $derived(long ? Math.min(MOST, ROOM / long) : 1);
  /** Only the browser knows how wide the letters are, and only once the font is there. */
  const measure: Attachment<SVGTextElement> = (node) => {
    let there = true;
    const says = name, read = () => { if (there && says) long = node.getComputedTextLength(); };
    read(); void document.fonts.ready.then(read);
    return () => { there = false; };
  };
  /** How fast it scrolls right now, as a share: it starts and stops softly, and stays where it came to. */
  let pace = 0, moving: { on: (dt: number, share: number) => void } | undefined, further = () => {};
  const drawings: Record<'planet' | 'circle' | 'wheels' | 'wall', () => Drawing> = { planet, circle: () => circle, wheels: () => wheels, wall: () => wall };
  const drawn: Attachment<HTMLElement> = (body) => {
    const canvases = [...body.querySelectorAll('canvas')], canvas = canvases[0];
    if (as === 'meet' || !canvas) return;
    const all = arts, style = getComputedStyle(canvas), one = drawnOn(canvases, { gap: parseFloat(style.columnGap), corner: parseFloat(style.getPropertyValue('--radius')) / 2, sharp: Math.min(2, devicePixelRatio), font: style.font, ink: style.color, name }, drawings[as]());
    let there = true, asked = false, size = () => {};
    const load = (art: string, at: number, asks = true) => {
      const picture = new Image();
      if (asks) picture.crossOrigin = 'anonymous';
      picture.onload = () => { if (!there) return; if (!asks) shut = true; one.has(at, picture); };
      // It may be there and only not let itself be read: then it is drawn, and no glass comes over the wall.
      picture.onerror = () => { if (there && asks && new URL(art, location.href).origin !== location.origin) load(art, at, false); };
      picture.src = art;
    };
    one.begin(all.length);
    const sight = nearScreen(canvas, (is) => {
      if (!is) return;
      sight();
      all.forEach((art, at) => load(art, at));
      size = resized(one.draw, canvas);
    });
    moving = one;
    void document.fonts.ready.then(() => { if (there) one.draw(); });
    further = () => {
      if (asked || !more) return;
      asked = true;
      void more().then((others) => { if (there) others.filter((art) => !all.includes(art)).forEach((art, i) => load(art, all.length + i)); }, () => { asked = false; });
    };
    return () => { there = false; moving = undefined; further = () => {}; sight(); size(); };
  };
  // It scrolls only while someone points at it, and a moment after until it has come to rest.
  let scrolls = false, rest = () => {};
  $effect(() => {
    if (as === 'meet' || !near || link.still) return;
    further();
    if (scrolls) return;
    scrolls = true;
    rest = link.glide((dt) => { if (pace) moving?.on(Math.min(dt, 0.1), pace); return (scrolls = near || pace > 0); }); // by hand: after a pause it does not jump
  });
  $effect(() => () => rest());
  let canvas = $state.raw<HTMLCanvasElement>(), shut = $state(false);
  // The glass over it looks at it only while there is any.
  $effect(() => (canvas && near && !shut ? scene?.()?.addSource(canvas) : undefined));
</script>

{#snippet picture(art: string | undefined)}{#if art}<img src={art} alt="" draggable="false" onerror={gone} />{/if}{/snippet}

<div class="world" data-as={as} {@attach here.watch} {@attach share('--near', () => near, 'push')} {@attach share('--slid', () => near, 'push', { hear: (now) => { pace = Math.max(0, now); } })} {@attach share('--aside', () => aside, 'refocus')}>
  <div class="body" {@attach drawn}>
    {#if as === 'planet'}
      <canvas class="round-it" data-part="behind"></canvas>
      <span class="core"><Look shape="circle" near={near && !shut} {held} {aside}><span class="round"><canvas bind:this={canvas} data-part="world"></canvas></span></Look></span>
      <Plane><canvas class="round-it" data-part="before"></canvas></Plane>
    {:else if as === 'meet'}
      <!-- Each world is a round, and what both of them cover is the title. -->
      <span class="round one">{@render picture(arts[1])}<i></i></span><span class="round two">{@render picture(arts[2])}<i></i></span>
      <span class="round one lens"><span class="round over"><span class="both">{@render picture(arts[0])}</span></span></span>
    {:else}
      <Look shape="wide" near={near && !shut} {held} {aside}><span class="wall" data-corner><canvas bind:this={canvas}></canvas>{#if as !== 'circle'}<span class="name" data-lg-ignore {@attach fade(() => !near, 'refocus')}><svg viewBox="0 0 {WIDE} {HIGH}" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><mask {id}><rect width={WIDE} height={HIGH} fill="white" /><g transform="translate({WIDE / 2} {HIGH / 2}) scale({much})"><text fill="black" {@attach measure}>{name}</text></g></mask><rect class="light" width={WIDE} height={HIGH} /><rect class="sheet" width={WIDE} height={HIGH} mask="url(#{id})" /></svg></span>{/if}</span></Look>
    {/if}
    <button class="hit" class:circle={as === 'planet'} type="button" data-corner aria-label={[name, line].filter(Boolean).join(', ')} {onclick} {@attach answer.watch}></button>
  </div>
  <div class="words"><Text lines={1}>{name}</Text>{#if line}<Text role="small" quiet lines={1}>{line}</Text>{/if}</div>
</div>

<style>
  .world { --near: 0; --aside: 0; --tall: var(--outer-card, var(--size-card)); display: grid; gap: var(--space-nest); }
  .body { position: relative; height: var(--tall); width: max-content; }
  .hit { --corner: var(--radius); --side: var(--tall); position: absolute; inset: 0; padding: 0; border: 0; background: none; cursor: pointer; pointer-events: auto; }
  .hit.circle { border-radius: var(--radius-round); }
  .words { width: 0; min-width: 100%; text-align: center; }
  [data-as='wall'] > .words, [data-as='circle'] > .words, [data-as='wheels'] > .words { text-align: start; }
  img { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: cover; }
  .round { position: relative; display: block; width: 100%; height: 100%; border-radius: var(--radius-round); overflow: hidden; }
  i { position: absolute; inset: 0; background: color-mix(in srgb, var(--canvas) calc(var(--aside) * 0.6 * 100%), transparent); } /* by hand: steps back as far as a card */

  /* The planet stands in the middle, and its titles go past it on both sides. by hand: how wide that is */
  [data-as='planet'] { --tall: min(var(--outer-card, var(--size-card)), calc((100vw - 2 * var(--space-edge)) / 1.55)); } /* by hand: as said above, and never wider than the page */
  /* It is as high as the planet, so what is above and below stands as near as it does to a card. The orbit goes on past that, over the name too. */
  [data-as='planet'] > .body { width: calc(var(--tall) * 1.55); height: calc(var(--tall) * 0.66); } /* by hand: as said above, and the size of the planet */
  .core { --outer-card: calc(var(--tall) * 0.66); position: absolute; top: 0; left: calc((var(--tall) * 1.55 - var(--outer-card)) / 2); } /* by hand: as said above */
  .core .round { width: var(--outer-card); height: var(--outer-card); }
  .round-it { position: absolute; top: calc(var(--tall) * -0.17); left: 0; height: var(--tall); --seen: color-mix(in srgb, var(--canvas) calc((1 - var(--aside) * 0.6) * 100%), transparent); mask-image: linear-gradient(var(--seen), var(--seen)); pointer-events: none; } /* by hand: steps back as far as a card, and half of what is past the planet is above it */

  /* Pointed at, the two come closer, so there is more of what they share. by hand: how far they stand apart */
  [data-as='meet'] > .body { --off: calc(var(--tall) * (0.52 - 0.3 * var(--near))); width: calc(var(--tall) * 1.6); } /* by hand: as said above */
  .one, .two { position: absolute; top: 0; left: calc((100% - var(--tall) - var(--off)) / 2); width: var(--tall); height: var(--tall); }
  .two { left: calc((100% - var(--tall) + var(--off)) / 2); }
  .lens > .over { position: absolute; left: var(--off); width: var(--tall); height: var(--tall); }
  .both { position: absolute; top: 0; left: calc(-1 * var(--off) / 2); width: 100%; height: 100%; }

  /* A wall of posters, leaning. It is there behind the name, a little lighter in the letters so that dark posters still make them. */
  .wall { --corner: var(--radius); --side: var(--tall); position: relative; display: block; height: var(--tall); aspect-ratio: var(--shape-wide); max-width: calc(100vw - 2 * var(--space-edge)); overflow: hidden; }
  canvas { font: var(--text-title); color: var(--ink); display: block; width: 100%; height: 100%; column-gap: var(--space-nest); }
  .name { position: absolute; inset: 0; visibility: hidden; }
  svg { display: block; width: 100%; height: 100%; }
  .sheet { fill: var(--canvas); fill-opacity: 0.82; } /* by hand: dark enough for the name to be read, and the wall still seen */
  .light { fill: var(--ink); fill-opacity: 0.3; } /* by hand: as in Cutout */
  text { font: var(--text-title); letter-spacing: var(--tracking-tight); text-anchor: middle; dominant-baseline: central; }
</style>
