<!-- One thing someone loves, as the card it is everywhere: a title, a book, an album or a game, with its badges and its menu. -->
<script lang="ts">
  import type { ComponentProps } from 'svelte';
  import type { Card } from '../../coastal';
  import Title from '../card/Title.svelte';
  import * as pool from '../row-styles/pool';
  import type { Thing } from './data';
  let { one, line = one.line, side = false, large = false, only = false, onpoint }: { one: Thing; line?: string; /** As a line. */ side?: boolean; large?: boolean; /** All cards round it are of one shape. */ only?: boolean; onpoint?: ComponentProps<typeof Card>['onpoint'] } = $props();
  const more = $derived({ ...(side && { place: 'side' as const }), ...(onpoint && { onpoint }) });
</script>

{#if one.title}<Title title={pool.card(one.title, line)} kind={one.title.kind === 'show' ? 'series' : 'film'} {large} caption={!large} {more} />
{:else}<Title title={{ id: one.id, name: one.name, line, tall: one.art, wide: one.wide ?? one.art, facts: {} }} kind={one.kind === 'music' ? 'album' : one.kind === 'game' ? 'game' : 'book'} {large} caption={!large} more={{ ...more, ...(only && { shape: 'poster' as const }) }} onopen={() => {}} />{/if}
