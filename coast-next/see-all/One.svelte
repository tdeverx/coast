<!-- One title in a part of the progress row, as that row draws it. -->
<script lang="ts">
  import Title from '../card/Title.svelte';
  import { atEpisode, lies } from '../progress/views';
  import * as pool from '../row-styles/pool';
  import type { Mine } from './data';
  let { one, wide = lies(one.part), side = false }: { one: Mine; wide?: boolean; /** As a line in the side. */ side?: boolean } = $props();
  const series = $derived(one.title.kind === 'show');
</script>

<Title title={pool.card(one.title, one.line, one.facts)} kind={!series ? 'film' : wide && atEpisode(one.part) ? 'episode' : 'series'} {wide} caption more={side ? { place: 'side' } : {}} />
