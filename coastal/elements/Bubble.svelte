<!--
  One thing someone said, in a drop of glass. It stands in a `Group`: it splits off from the glass it was said in, and flows back into it.
  Yours holds a tint, that of someone else has their picture. What others feel about it comes up at its end, and the drop grows for it.
-->
<script lang="ts">
  import Swap from '../materials/Swap.svelte';
  import Avatar from './Avatar.svelte';
  import type { ChatLine } from './chat';
  import Surface from './Surface.svelte';
  import Text from './Text.svelte';
  let { line, first = true, connected, pressed, onjoin, onclick }: {
    line: ChatLine;
    /** The first in a row from the same person, which has their picture. */
    first?: boolean;
    /** One with the glass it came out of, or pulled away from it. */
    connected?: boolean | number;
    /** It is the one that is being answered. */
    pressed?: boolean;
    /** It has flowed back, and is out of sight. */
    onjoin?: () => void;
    /** Answers it with a reaction. */
    onclick?: () => void;
  } = $props();
  const signs = $derived(line.signs ?? []), count = $derived(signs.reduce((sum, one) => sum + one.count, 0));
  const felt = $derived(signs.slice(0, 3).map(({ sign }) => sign).join('') + (count > 1 ? ` ${count}` : ''));
  const label = $derived([line.from?.name ?? 'You', line.text].join(': ') + (count ? `. Reactions: ${felt}` : ''));
</script>

<Surface material="glass" nest fit tinted={!line.from} {label} {connected} {pressed} {onjoin} {onclick}>
  {#if line.from && first}<Avatar name={line.from.name} art={line.from.art} />{/if}
  <span class="words"><Text>{line.text}</Text></span>
  <span class="signs"><Swap id={felt || undefined} what={felt || undefined} fit>{#snippet children(says)}<span class="felt"><Surface shape="round" size="small" fit><Text role="small" counts>{says}</Text></Surface></span>{/snippet}</Swap></span>
</Surface>

<style>
  /* It is there to be read, so all of the ink stays although it can be pressed. */
  .words, .felt { --share: 100%; }
  .words { min-width: 0; overflow-wrap: anywhere; }
  /* With nothing in it, it takes no room: what comes brings its own, and what the words kept at their end. */
  .signs { display: block; flex: none; margin-inline: calc(-1 * var(--space-nest)) var(--outer-ink); }
  .felt { display: block; margin-inline: var(--space-nest) calc(-1 * var(--outer-ink)); }
</style>
