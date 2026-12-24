<!-- The media card as a result. Anything without a picture is the same card with its icon. The rest step back from the one you are on. -->
<script lang="ts">
  import Icon from '../../../coastal/elements/Icon.svelte';
  import Media from '../../../coastal/elements/Media.svelte';
  import Text from '../../../coastal/elements/Text.svelte';
  import Shade from '../../../coastal/materials/Shade.svelte';
  import type { Item } from '../brain/bar.svelte';
  let { item, lit = false, onclick, onpointermove }: { item: Item; lit?: boolean; onclick: () => void; onpointermove?: () => void } = $props();
  const shape = $derived(item.title?.medium === 'listen' ? 'square' as const : 'poster' as const);
</script>

<button type="button" id="bar-{item.id}" role="option" aria-selected={lit} aria-label={item.name} {onclick} {onpointermove}>
  <Media name="" art={(item.title && (item.title.tall ?? item.title.wide)) ?? undefined} {shape} />
  {#if !item.title}<span class="mark"><Icon name={item.icon} /><Text>{item.name}</Text></span>{/if}
  <span class="step" class:lit><Shade /></span>
</button>

<style>
  button { position: relative; display: block; padding: 0; border: 0; border-radius: var(--radius); background: none; color: var(--ink); overflow: hidden; cursor: pointer; }
  .mark { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: var(--space-nest); }
  .step { position: absolute; inset: 0; opacity: 1; transition: opacity var(--motion); }
  .lit { opacity: 0; }
</style>
