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
  import { drawnOn, wall as leaning } from './leaning';
  import Look from './Look.svelte';
  import { useNearby } from './nearby.svelte';
  import { gone } from './gone';
  import Text from './Text.svelte';
  let { name, line, arts, more, as = 'orbit', onclick }: {
    /** Of the world or the network, or of the title two worlds meet in. */
    name: string;
    line?: string;
    /** For an `orbit` the world and then up to six titles, for a `meet` the title and then a wide picture of each world, for a `wall` six posters. */
    arts: string[];
    /** More posters for a `wall`, asked for once it is pointed at. Without it, it goes on with the ones it has. */
    more?: () => Promise<string[]>;
    /** `wall`: through the letters of its name. Pointed at, the name goes and the wall scrolls for as long as that lasts, with any of its posters coming in. */
    as?: 'orbit' | 'meet' | 'wall';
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
  let pace = 0, wall: ReturnType<typeof drawnOn> | undefined, further = () => {};
  const drawn: Attachment<HTMLCanvasElement> = (canvas) => {
    const all = arts, style = getComputedStyle(canvas), one = drawnOn([canvas], { gap: parseFloat(style.columnGap), corner: parseFloat(style.getPropertyValue('--radius')) / 2, sharp: Math.min(2, devicePixelRatio), font: style.font, ink: style.color, name }, leaning);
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
    wall = one;
    further = () => {
      if (asked || !more) return;
      asked = true;
      void more().then((others) => { if (there) others.filter((art) => !all.includes(art)).forEach((art, i) => load(art, all.length + i)); }, () => { asked = false; });
    };
    return () => { there = false; wall = undefined; further = () => {}; sight(); size(); };
  };
  // It scrolls only while someone points at it, and a moment after until it has come to rest.
  let scrolls = false, rest = () => {};
  $effect(() => {
    if (as !== 'wall' || !near || link.still) return;
    further();
    if (scrolls) return;
    scrolls = true;
    rest = link.glide((dt) => { if (pace) wall?.on(Math.min(dt, 0.1), pace); return (scrolls = near || pace > 0); }); // by hand: after a pause it does not jump
  });
  $effect(() => () => rest());
  let canvas = $state.raw<HTMLCanvasElement>(), shut = $state(false);
  // The glass over it looks at it only while there is any.
  $effect(() => (canvas && near && !shut ? scene?.()?.addSource(canvas) : undefined));
  const moons = $derived(arts.slice(1, 7));
  const put = (values: Record<string, number>) => (node: HTMLElement) => { for (const [name, much] of Object.entries(values)) node.style.setProperty(name, String(much)); };
</script>

{#snippet picture(art: string | undefined)}{#if art}<img src={art} alt="" draggable="false" onerror={gone} />{/if}{/snippet}

<div class="world" data-as={as} {@attach here.watch} {@attach share('--near', () => near, 'push')} {@attach share('--slid', () => near, 'push', { hear: (now) => { pace = Math.max(0, now); } })} {@attach share('--aside', () => aside, 'refocus')}>
  <div class="body">
    {#if as === 'orbit'}
      <span class="path"></span>
      <span class="core"><Look shape="circle" {near} {held} {aside}><span class="round">{@render picture(arts[0])}</span></Look></span>
      {#each moons as art, i (i)}<span class="moon" {@attach put({ '--at': i / moons.length })}><span class="round">{@render picture(art)}<i></i></span></span>{/each}
    {:else if as === 'meet'}
      <!-- Each world is a round, and what both of them cover is the title. -->
      <span class="round one">{@render picture(arts[1])}<i></i></span><span class="round two">{@render picture(arts[2])}<i></i></span>
      <span class="round one lens"><span class="round over"><span class="both">{@render picture(arts[0])}</span></span></span>
    {:else}
      <Look shape="wide" near={near && !shut} {held} {aside}><span class="wall" data-corner><canvas bind:this={canvas} {@attach drawn}></canvas><span class="name" data-lg-ignore {@attach fade(() => !near, 'refocus')}><svg viewBox="0 0 {WIDE} {HIGH}" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><mask {id}><rect width={WIDE} height={HIGH} fill="white" /><g transform="translate({WIDE / 2} {HIGH / 2}) scale({much})"><text fill="black" {@attach measure}>{name}</text></g></mask><rect class="light" width={WIDE} height={HIGH} /><rect class="sheet" width={WIDE} height={HIGH} mask="url(#{id})" /></svg></span></span></Look>
    {/if}
    <button class="hit" class:circle={as === 'orbit'} type="button" data-corner aria-label={[name, line].filter(Boolean).join(', ')} {onclick} {@attach answer.watch}></button>
  </div>
  <div class="words"><Text lines={1}>{name}</Text>{#if line}<Text role="small" quiet lines={1}>{line}</Text>{/if}</div>
</div>

<style>
  .world { --near: 0; --aside: 0; --tall: var(--outer-card, var(--size-card)); display: grid; gap: var(--space-nest); }
  .body { position: relative; height: var(--tall); width: max-content; }
  .hit { --corner: var(--radius); --side: var(--tall); position: absolute; inset: 0; padding: 0; border: 0; background: none; cursor: pointer; pointer-events: auto; }
  .hit.circle { border-radius: var(--radius-round); }
  .words { width: 0; min-width: 100%; text-align: center; }
  [data-as='wall'] > .words { text-align: start; }
  img { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: cover; }
  .round { position: relative; display: block; width: 100%; height: 100%; border-radius: var(--radius-round); overflow: hidden; }
  i { position: absolute; inset: 0; background: color-mix(in srgb, var(--canvas) calc(var(--aside) * 0.6 * 100%), transparent); } /* by hand: steps back as far as a card */

  /* Its titles stand round it like moons, and go round and out a little when it is pointed at. by hand: how large each is, and how far they go */
  [data-as='orbit'] > .body { width: var(--tall); }
  .core { --outer-card: calc(var(--tall) * 0.6); position: absolute; inset: calc(var(--tall) * 0.2); } /* by hand: as said above */
  .core > :global(*) { height: 100%; }
  .core .round { width: var(--outer-card); height: var(--outer-card); }
  .path { position: absolute; inset: calc(var(--tall) * (0.1 - 0.02 * var(--near))); border: var(--size-line) solid var(--fill-quiet); border-radius: var(--radius-round); } /* by hand: as said above */
  .moon { --at: 0; --turned: calc(var(--at) * 1turn + 0.08turn + var(--near) * 0.16turn); position: absolute; inset: 0; margin: auto; width: calc(var(--tall) * 0.2); height: calc(var(--tall) * 0.2); transform: rotate(var(--turned)) translateY(calc(var(--tall) * (-0.4 - 0.02 * var(--near)))) rotate(calc(-1 * var(--turned))); pointer-events: none; } /* by hand: as said above */

  /* Pointed at, the two come closer, so there is more of what they share. by hand: how far they stand apart */
  [data-as='meet'] > .body { --off: calc(var(--tall) * (0.52 - 0.3 * var(--near))); width: calc(var(--tall) * 1.6); } /* by hand: as said above */
  .one, .two { position: absolute; top: 0; left: calc((100% - var(--tall) - var(--off)) / 2); width: var(--tall); height: var(--tall); }
  .two { left: calc((100% - var(--tall) + var(--off)) / 2); }
  .lens > .over { position: absolute; left: var(--off); width: var(--tall); height: var(--tall); }
  .both { position: absolute; top: 0; left: calc(-1 * var(--off) / 2); width: 100%; height: 100%; }

  /* A wall of posters, leaning. It is there behind the name, a little lighter in the letters so that dark posters still make them. */
  .wall { --corner: var(--radius); --side: var(--tall); position: relative; display: block; height: var(--tall); aspect-ratio: var(--shape-wide); max-width: calc(100vw - 2 * var(--space-edge)); overflow: hidden; }
  canvas { display: block; width: 100%; height: 100%; column-gap: var(--space-nest); }
  .name { position: absolute; inset: 0; visibility: hidden; }
  svg { display: block; width: 100%; height: 100%; }
  .sheet { fill: var(--canvas); fill-opacity: 0.82; } /* by hand: dark enough for the name to be read, and the wall still seen */
  .light { fill: var(--ink); fill-opacity: 0.3; } /* by hand: as in Cutout */
  text { font: var(--text-title); letter-spacing: var(--tracking-tight); text-anchor: middle; dominant-baseline: central; }
</style>
