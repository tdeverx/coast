<!-- Every picture there is for one slot, one page further in the sidebar: in the language someone reads, without words, and all the others. -->
<script lang="ts">
  import { Section } from '../../coastal';
  import { shelves, type Picking, type Slot } from './picking.svelte';
  import Shelf from './Shelf.svelte';
  let { picking, of: slot }: { picking: Picking; of: Slot } = $props();
  /** by hand: more than the side shows at once, and as many again each time the end comes near */
  const MANY = 18;
  const all = $derived(shelves(picking.title.options[slot]));
  let shown = $state<Record<string, number>>({});
</script>

{#each all as { id, name, options }, i (id)}
  {@const many = shown[id] ?? MANY}
  <Section title={name} mark={String(options.length)} alone={all.length < 2} list="cards" size="large" onend={options.length > many ? () => { shown[id] = many + MANY; } : undefined}><Shelf {picking} of={slot} roomy automatic={!i} options={options.slice(0, many)} /></Section>
{/each}
