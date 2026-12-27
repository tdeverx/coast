<!--
  A picture that holds something back until it is `open`: the `picture` of a `Card`. The card stays the same card, only what is on it changes.
  Seen from too near, in a sleeve with a few words on it, as the letters of a line, as the shape of a sound, with another picture on its back, or run together with the ones beside it.
-->
<script lang="ts">
  import { useMotion } from '../materials/linked.svelte';
  import Shade from '../materials/Shade.svelte';
  import Text from './Text.svelte';
  let { art, as = 'close', open = false, shape = 'poster', text = '', back, peaks = [], at = [0.5, 0.5] }: {
    art: string;
    /** `close`: a small part of it, very large. `sleeve`: in a sleeve in its own colours. `words`: only through the letters of `text`. `sound`: only through bars as high as `peaks`. `turn`: what is on its `back`. `melt`: it runs over into the pictures on both sides. */
    as?: 'close' | 'sleeve' | 'words' | 'sound' | 'turn' | 'melt';
    /** All of the picture is there. For a `turn`, its back. */
    open?: boolean;
    /** The same as the card has. */
    shape?: 'poster' | 'wide' | 'square';
    /** What stands on a `sleeve`, one thing on each line, the line of `words`, or what the back of a `turn` is called. */
    text?: string;
    /** The other picture of a `turn`. */
    back?: string;
    /** How loud it is, one for each bar, from 0 to 1. */
    peaks?: number[];
    /** Which part `close` shows, from the left and from the top, from 0 to 1. */
    at?: [number, number];
  } = $props();
  const { share } = useMotion();
  const put = (values: Record<string, number>) => (node: HTMLElement) => { for (const [name, much] of Object.entries(values)) node.style.setProperty(name, String(much)); };
</script>

<span class="veil" data-as={as} data-shape={shape} data-corner={as === 'turn' || as === 'melt' ? undefined : ''} {@attach share('--open', () => open, as === 'turn' ? 'carry' : 'push')} {@attach put({ '--x': at[0], '--y': at[1] })}>
  {#if as === 'turn'}
    <span class="both">
      <span class="side" data-corner><img src={art} alt="" draggable="false" /></span>
      <span class="side other" data-corner><img src={back ?? art} alt="" draggable="false" />{#if text}<span class="cover"><Shade edge="top" /></span><span class="said"><Text role="title">{text}</Text></span>{/if}</span>
    </span>
  {:else if as === 'melt'}
    <span class="spread" data-corner><img src={art} alt="" draggable="false" /></span>
  {:else}
    <img src={art} alt="" draggable="false" />
    {#if as === 'sleeve'}
      <span class="sleeve"><img class="field" src={art} alt="" draggable="false" /><span class="cover shade"></span><span class="said">{#each text.split('\n') as line (line)}<Text role="title">{line}</Text>{/each}</span></span>
    {:else if as === 'words' || as === 'sound'}
      <img class="again" src={art} alt="" draggable="false" data-lg-ignore />
      <!-- The glass cannot draw how one layer colours another, so it only sees the picture itself. -->
      <span class="cut" data-lg-ignore>{#if as === 'words'}<span class="line"><Text role="long">{text}</Text></span>{:else}{#each peaks as peak, i (i)}<span class="bar" {@attach put({ '--peak': peak })}></span>{/each}{/if}</span>
    {/if}
  {/if}
</span>

<style>
  .veil { --open: 0; --x: 0.5; --y: 0.5; --tall: var(--outer-card, var(--size-card)); --corner: var(--outer-corner, var(--radius)); --side: var(--tall); position: relative; display: block; height: var(--tall); aspect-ratio: var(--shape-poster); max-width: calc(100vw - 2 * var(--space-edge)); overflow: hidden; }
  [data-shape='wide'] { aspect-ratio: var(--shape-wide); }
  [data-shape='square'] { aspect-ratio: var(--shape-square); }
  img { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: cover; }
  .cover { position: absolute; inset: 0; }
  .shade { background: color-mix(in srgb, var(--canvas) calc(100% * 0.35), transparent); } /* by hand: only as dark as large words need */
  .said { position: absolute; inset: var(--space-gap); display: grid; align-content: start; gap: var(--space-tight); }

  /* by hand: near enough that it could be anything, and still a clue */
  [data-as='close'] > img { transform-origin: calc(var(--x) * 100%) calc(var(--y) * 100%); transform: scale(calc(1 + (1 - var(--open)) * 5)); }

  /* The sleeve is drawn off upwards. by hand: what is on it is so large that only its colours are left */
  .sleeve { position: absolute; inset: 0; overflow: hidden; transform: translateY(calc(var(--open) * -100%)); }
  .field { transform: scale(12); }

  /* What is black on it takes the picture away, what is ink lets it through, and ink is all there is once it is open. */
  [data-as='words'], [data-as='sound'] { --corner: calc(var(--radius) * max(var(--open), 0.05)); isolation: isolate; } /* by hand: no corner at all cannot be drawn */
  [data-as='words'] > img, [data-as='sound'] > img { clip-path: inset(calc((1 - var(--open)) * var(--size-line))); }
  .again { mix-blend-mode: screen; }
  .cut { position: absolute; inset: 0; display: flex; align-items: center; color: var(--ink); background: color-mix(in srgb, var(--ink) calc(var(--open) * 100%), var(--canvas)); mix-blend-mode: multiply; }
  .line { width: 100%; }
  .bar { --peak: 1; flex: 1; height: calc((var(--peak) + (1 - var(--peak)) * var(--open)) * 100%); margin-inline: calc((1 - var(--open)) * var(--size-line)); border-radius: var(--radius-round); background: var(--ink); }

  .veil[data-as='turn'], .veil[data-as='melt'] { overflow: visible; }
  [data-as='turn'] { perspective: calc(4 * var(--tall)); } /* by hand: from how far it is seen */
  .both { position: absolute; inset: 0; transform-style: preserve-3d; transform: rotateY(calc(var(--open) * 0.5turn)); }
  .side { position: absolute; inset: 0; overflow: hidden; backface-visibility: hidden; }
  .other { transform: rotateY(0.5turn); }

  /* It reaches past its card on both sides, and comes up softly over the end of the one before. Its own end is under the next one. Once it is open it draws back into the card. */
  .spread { --shut: calc(1 - var(--open)); --reach: calc(var(--shut) * 2 * var(--space-gap)); --soft: calc(var(--shut) * 3 * var(--space-gap)); --corner: calc(var(--radius) * max(var(--open), 0.05)); position: absolute; inset: 0 calc(-1 * (var(--reach) + var(--soft))) 0 calc(-1 * var(--reach)); overflow: hidden; mask-image: linear-gradient(to right, transparent, var(--canvas) var(--soft), var(--canvas) calc(100% - var(--soft)), transparent); } /* by hand: no corner at all cannot be drawn */
</style>
