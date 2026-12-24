<!--
  One thing someone said, in a drop of glass. It stands in a `Group`: it splits off from the glass it was said in, and flows back into it.
  Whoever said it stands at the edge the chat stands at, so all heads are under each other, and yours holds a tint besides. What others feel
  about it comes up at the other end, and the drop grows for it.
-->
<script lang="ts">
  import Swap from '../materials/Swap.svelte';
  import Avatar from './Avatar.svelte';
  import type { ChatLine, Who } from './chat';
  import { useMotion } from '../materials/linked.svelte';
  import Surface from './Surface.svelte';
  import Text from './Text.svelte';
  let { line, you, at = 'left', away = 0, connected, pressed, onjoin, onclick }: {
    line: ChatLine;
    /** You, for the picture beside what you said. */
    you?: Who;
    /** The side the pictures stand at, which is the one the chat stands at. */
    at?: 'left' | 'right';
    /** How far it is on its way out of sight, from 0 to 1. What is in it goes out of focus with that. */
    away?: number;
    /** One with the glass it came out of, or pulled away from it. */
    connected?: boolean | number;
    /** It is the one that is being answered. */
    pressed?: boolean;
    /** It has flowed back, and is out of sight. */
    onjoin?: () => void;
    /** Answers it with a reaction. */
    onclick?: () => void;
  } = $props();
  const { soften } = useMotion(), who = $derived(line.from ?? you);
  const signs = $derived(line.signs ?? []), count = $derived(signs.reduce((sum, one) => sum + one.count, 0));
  const felt = $derived(signs.slice(0, 3).map(({ sign }) => sign).join('') + (count > 1 ? ` ${count}` : ''));
  const label = $derived([line.from?.name ?? 'You', line.text].join(': ') + (count ? `. Reactions: ${felt}` : ''));
</script>

{#snippet head()}{#if who}<Avatar name={who.name} art={who.art} />{/if}{/snippet}
{#snippet answers()}<span class="signs"><Swap id={felt || undefined} what={felt || undefined} fit>{#snippet children(says)}<span class="felt"><Surface shape="round" size="small" fit><Text role="small" counts>{says}</Text></Surface></span>{/snippet}</Swap></span>{/snippet}

<Surface material="glass" nest fit tinted={!line.from} {label} {connected} {pressed} {onjoin} {onclick}>
  <span class="all" data-at={at} data-ends {@attach soften(() => away)}>
    {@render (at === 'left' ? head : answers)()}
    <span class="words"><Text>{line.text}</Text></span>
    {@render (at === 'left' ? answers : head)()}
  </span>
</Surface>

<style>
  .all { display: flex; align-items: center; gap: var(--space-nest); min-width: 0; }
  /* It is there to be read, so all of the ink stays although it can be pressed. */
  .words, .felt { --share: 100%; }
  .words { min-width: 0; overflow-wrap: anywhere; }
  /* With nothing in it, it takes no room: what comes brings its own, and what the words kept at their end. */
  .signs { display: block; flex: none; }
  .felt { display: block; }
  [data-at='left'] > .signs { margin-inline: calc(-1 * var(--space-nest)) var(--outer-ink); }
  [data-at='left'] .felt { margin-inline: var(--space-nest) calc(-1 * var(--outer-ink)); }
  [data-at='right'] > .signs { margin-inline: var(--outer-ink) calc(-1 * var(--space-nest)); }
  [data-at='right'] .felt { margin-inline: calc(-1 * var(--outer-ink)) var(--space-nest); }
</style>
