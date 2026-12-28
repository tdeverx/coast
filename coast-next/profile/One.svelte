<!-- One thing someone loves, as the card it is everywhere: a title, a book, an album or a game. -->
<script lang="ts">
  import { Card } from '../../coastal';
  import Title from '../card/Title.svelte';
  import * as pool from '../row-styles/pool';
  import type { Thing } from './data';
  let { one, line = one.line, side = false, large = false, only = false }: { one: Thing; line?: string; /** As a line. */ side?: boolean; large?: boolean; /** All cards round it are of one shape. */ only?: boolean } = $props();
</script>

{#if one.title}<Title title={{ ...pool.card(one.title, line), facts: {} }} kind={one.title.kind === 'show' ? 'series' : 'film'} {large} caption={!large} more={side ? { place: 'side' } : {}} />
{:else}<Card shape={large ? 'wide' : one.kind === 'music' && !only ? 'square' : 'poster'} size={large ? 'large' : 'card'} place={side ? 'side' : 'page'} name={one.name} {line} art={(large && one.wide) || one.art} caption={!large} onclick={() => {}} />{/if}
