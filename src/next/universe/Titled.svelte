<!-- A title of a universe on Coast's card. One Coast knows only by name is a card without a picture and without a page. -->
<script lang="ts">
  import { Card } from 'coastal';
  import type { UniverseTitle } from '#lib/universes/model.js';
  import Title from '../card/Title.svelte';
  import { cardOf } from './shown';
  let { title, small = false, wide = false, aside = false }: { title: UniverseTitle; small?: boolean; wide?: boolean; aside?: boolean } = $props();
  const shown = $derived(cardOf(title));
</script>

{#if shown}<Title title={shown} {small} {wide} {aside} still guide={!small} caption={wide} />
{:else}<Card name={title.name} icon={title.kind === 'series' ? 'tv' : 'film'} size={small ? 'small' : 'card'} shape={wide ? 'wide' : 'poster'} caption={wide ? 'inside' : false} line={title.out?.slice(0, 4)} {aside} />{/if}
