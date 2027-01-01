<!-- Every picture there is for one of them, one page further in the sidebar. -->
<script lang="ts">
  import { Section } from 'coastal';
  import type { ArtworkSlot } from '#lib/media/artwork-choice.js';
  import { names } from './choose';
  import type { Picking } from './picking.svelte';
  import Shelf from './Shelf.svelte';
  let { picking, of: slot }: { picking: Picking; of: ArtworkSlot } = $props();
  /** by hand: more than the side shows at once, and as many again each time the end comes near */
  const MANY = 18;
  let shown = $state(MANY);
</script>

<Section title={names[slot]} alone list="cards" size="large" onend={picking.options(slot).length > shown ? () => (shown += MANY) : undefined}><Shelf {picking} of={slot} many={shown} /></Section>
