<!--
  A glass ticket round the one `Card`: when someone saw it, and with whom. The glass has the colours of the picture, and is drawn in where it is torn. Pointed at, the stub pulls away.
  The card stays the same card, and answers as it does anywhere.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Group from '../materials/Group.svelte';
  import Heads from './Heads.svelte';
  import { useNearby } from './nearby.svelte';
  import type { Face } from './note';
  import Surface from './Surface.svelte';
  import Text from './Text.svelte';
  let { day, line, art, faces = [], children }: {
    /** When it was. */
    day: string;
    /** Where, or at what time. */
    line?: string;
    /** What shines through the glass: the picture of the card, or a wide one of the same. */
    art?: string;
    /** Who else was there. */
    faces?: Face[];
    /** The `Card`. */
    children: Snippet;
  } = $props();
  const { share } = useMotion(), here = useNearby(undefined, true);
</script>

{#snippet through()}{#if art}<img src={art} alt="" draggable="false" />{/if}<i></i>{/snippet}

<div class="ticket" {@attach here.watch} {@attach share('--near', () => here.near, 'push')} {@attach share('--aside', () => here.aside, 'refocus')}>
  <span class="behind main" data-corner>{@render through()}</span><span class="behind stub" data-corner>{@render through()}</span>
  <Group down gap="tight">
    <Surface material="glass" size="panel" nest>{@render children()}</Surface>
    <div class="loose"><Surface material="glass" size="panel" nest><div class="said" data-ends><span class="when"><Text lines={1}>{day}</Text>{#if line}<Text role="small" quiet lines={1}>{line}</Text>{/if}</span>{#if faces.length}<Heads {faces} small />{/if}</div></Surface></div>
  </Group>
</div>

<style>
  .ticket { --near: 0; --aside: 0; --foot: calc(var(--size-control) + 2 * var(--space-nest)); position: relative; width: max-content; }
  /* The picture once more, under the glass, and never past it. */
  .behind { --corner: calc(var(--radius) + var(--space-nest)); --side: var(--size-card); position: absolute; inset: var(--size-line); overflow: hidden; }
  i { position: absolute; inset: 0; background: color-mix(in srgb, var(--canvas) calc(var(--aside) * 0.6 * 100%), transparent); } /* by hand: steps back as far as a card */
  .main { bottom: calc(var(--foot) + var(--space-tight)); }
  .stub { --side: var(--foot); top: auto; height: calc(var(--foot) - var(--size-line)); translate: 0 calc(var(--near) * var(--space-nest)); }
  img { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: cover; }
  .stub > img { object-position: bottom; }
  .loose { translate: 0 calc(var(--near) * var(--space-nest)); }
  .said { display: flex; align-items: center; gap: var(--space-nest); height: var(--size-control); }
  .when { flex: 1; width: 0; }
</style>
