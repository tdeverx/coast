<!--
  What people make of a title, for the one `Card` in it: what someone said about it, or where two of them stand on the same five stars.
  It is only what stands round the card. The card stays the same card.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Blurred from '../materials/Blurred.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Avatar from './Avatar.svelte';
  import { useNearby } from './nearby.svelte';
  import type { Face } from './note';
  import Text from './Text.svelte';
  let { text, art, who, given, children }: {
    /** What the first of them said. */
    text?: string;
    /** What it was said about, for the colour of the bubble. */
    art?: string;
    who: Face[];
    /** The stars of each, from 1 to 5, in place of a `text`. */
    given?: number[];
    /** The `Card`. */
    children: Snippet;
  } = $props();
  const { share } = useMotion(), here = useNearby(undefined, true);
  /** by hand: from the first of five stars to the last */
  const last = 4, stars = [0, 1, 2, 3, 4];
  const put = (values: Record<string, number>) => (node: HTMLElement) => { for (const [name, much] of Object.entries(values)) node.style.setProperty(name, String(much)); };
</script>

<div class="voice" {@attach here.watch} {@attach share('--near', () => here.near, 'push')} {@attach share('--aside', () => here.aside, 'refocus')}>
  {@render children()}
  {#if text}<div class="said"><div class="bubble" data-corner>{#if art}<Blurred {art} />{/if}<i></i><div class="words"><Text lines={2}>{text}</Text></div></div><span class="tail">{#if art}<Blurred {art} from="bottom" />{/if}<i></i></span><span class="head"><Avatar {...who[0]!} /></span></div>{/if}
  {#if given}<div class="scale"><span class="line" {@attach put({ '--low': (Math.min(...given) - 1) / last, '--high': (Math.max(...given) - 1) / last })}></span>{#each stars as star (star)}<span class="mark" {@attach put({ '--at': star / last })}></span>{/each}{#each who as face, i (face.name)}<span class="stands" {@attach put({ '--at': (given[i]! - 1) / last })}><Avatar {...face} /></span>{/each}</div>{/if}
</div>

<style>
  .voice { --near: 0; --aside: 0; display: grid; }
  i { position: absolute; inset: 0; background: color-mix(in srgb, color-mix(in srgb, var(--ink) calc(0.3 * 100%), var(--canvas)) calc((0.45 + var(--aside) * 0.25) * 100%), transparent); } /* by hand: the paper of a ticket, so words can be read on it */
  /* It is as wide as the card, whatever is said. Pointed at, it comes up a little. */
  .said { order: -1; position: relative; width: 0; min-width: 100%; padding-block-end: calc(var(--size-control) / 2 + var(--space-tight)); margin-block-end: calc(var(--size-control) / -2); transform: translateY(calc(var(--near) * -1 * var(--space-tight))); pointer-events: none; }
  .bubble { --corner: var(--radius); --side: var(--height-row); position: relative; width: fit-content; max-width: 100%; overflow: hidden; }
  .words { position: relative; margin: var(--space-gap); }
  .tail { position: absolute; left: calc(var(--space-gap) + var(--size-control) - var(--space-tight)); bottom: calc(var(--size-control) / 2 - var(--space-nest)); width: var(--space-nest); height: var(--space-nest); border-radius: var(--radius-round); overflow: hidden; }
  .head { position: absolute; left: var(--space-gap); bottom: 0; }

  .scale { --run: calc(100% - var(--size-control)); position: relative; height: var(--size-control); margin-block-start: var(--space-nest); }
  .line, .mark { position: absolute; top: calc((100% - var(--size-line)) / 2); height: var(--size-line); }
  .line { --low: 0; --high: 1; left: calc(var(--size-control) / 2 + var(--low) * var(--run)); width: calc((var(--high) - var(--low)) * var(--run)); background: var(--ink); }
  .mark { --at: 0; left: calc(var(--size-control) / 2 - var(--space-tight) / 2 + var(--at) * var(--run)); top: calc((100% - var(--space-tight)) / 2); width: var(--space-tight); height: var(--space-tight); border-radius: var(--radius-round); background: var(--ink); }
  .stands { --at: 0; position: absolute; top: 0; left: calc(var(--at) * var(--run)); }
</style>
