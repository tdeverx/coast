<!--
  A place many titles belong to, as one thing to open: a world with its titles going round it, two worlds where they meet, or a network as a wall of what it has made.
  It answers like a `Card`, and the rest of its row steps back.
-->
<script lang="ts">
  import { useAnswer } from '../materials/answer.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Shade from '../materials/Shade.svelte';
  import Look from './Look.svelte';
  import { useNearby } from './nearby.svelte';
  import Text from './Text.svelte';
  let { name, line, arts, as = 'orbit', onclick }: {
    /** Of the world or the network, or of the title two worlds meet in. */
    name: string;
    line?: string;
    /** For an `orbit` the world and then up to six titles, for a `meet` the title and then a wide picture of each world, for a `wall` six posters. */
    arts: string[];
    as?: 'orbit' | 'meet' | 'wall';
    onclick?: () => void;
  } = $props();
  const { share } = useMotion(), answer = useAnswer(() => true, () => false), here = useNearby(undefined);
  const near = $derived(here.near), aside = $derived(here.aside), held = $derived(answer.steps > 2);
  /** by hand: as many as fill the corners too. Two posters are above each other in a column before they come again */
  const columns = [0, 1, 2], rows = [0, 1, 2, 3];
  const moons = $derived(arts.slice(1, 7));
  const put = (values: Record<string, number>) => (node: HTMLElement) => { for (const [name, much] of Object.entries(values)) node.style.setProperty(name, String(much)); };
</script>

{#snippet picture(art: string | undefined)}{#if art}<img src={art} alt="" draggable="false" />{/if}{/snippet}

<div class="world" data-as={as} {@attach here.watch} {@attach share('--near', () => near, 'push')} {@attach share('--aside', () => aside, 'refocus')}>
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
      <!-- No glass comes over it: that cannot draw what leans, and would set it straight. The columns are the answer. -->
      <Look shape="wide" {aside}><span class="wall" data-corner><span class="leans">{#each columns as column (column)}<span class="column" data-odd={column % 2 ? '' : undefined}>{#each rows as at (at)}<span class="poster" data-corner>{@render picture(arts[(column * 2 + at) % arts.length])}</span>{/each}</span>{/each}</span><span class="cover"><Shade /></span><span class="sign"><Text role="hero" long>{name}</Text></span></span></Look>
    {/if}
    <button class="hit" class:circle={as === 'orbit'} type="button" data-corner aria-label={[name, line].filter(Boolean).join(', ')} {onclick} {@attach answer.watch}></button>
  </div>
  <div class="words">{#if as !== 'wall'}<Text lines={1}>{name}</Text>{/if}{#if line}<Text role={as === 'wall' ? 'body' : 'small'} quiet={as !== 'wall'} lines={1}>{line}</Text>{/if}</div>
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

  /* A wall of posters, leaning. Pointed at, the columns slide past each other. by hand: how far it leans, and how large it is to fill the corners */
  .wall { --corner: var(--radius); --side: var(--tall); position: relative; display: block; height: var(--tall); aspect-ratio: var(--shape-wide); max-width: calc(100vw - 2 * var(--space-edge)); overflow: hidden; }
  .leans { position: absolute; inset: calc(-0.3 * var(--tall)) calc(-0.1 * var(--tall)); display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--space-nest); transform: rotate(0.03turn); } /* by hand: as said above */
  .column { display: grid; align-content: start; gap: var(--space-nest); transform: translateY(calc(-0.2 * var(--tall) - var(--near) * 0.14 * var(--tall))); } /* by hand: as said above */
  .column[data-odd] { transform: translateY(calc(-0.42 * var(--tall) + var(--near) * 0.14 * var(--tall))); } /* by hand: as said above */
  .poster { --corner: calc(var(--radius) / 2); --side: calc(var(--tall) / 2); position: relative; display: block; aspect-ratio: var(--shape-poster); overflow: hidden; }
  .cover { position: absolute; inset: 0; }
  .sign { position: absolute; inset: 0; display: grid; place-content: center; text-align: center; }
</style>
