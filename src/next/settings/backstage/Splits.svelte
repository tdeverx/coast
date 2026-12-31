<!-- Seasons that TMDB keeps as shows of their own: which belong together, which might, and which season nobody found a show for. -->
<script lang="ts">
  import { Cell, Cells, Stack } from 'coastal';
  import type { SplitShow } from '#lib/server/split-shows.server.js';
  import { byRoot, looseLine, placeOf, wordOf } from './splits';
  import type { Splits } from './linked.svelte';
  let { splits, still = false, onopen }: { splits: Splits; /** They may only be looked at. */ still?: boolean; onopen: (path: string) => void } = $props();
</script>

{#snippet line(one: SplitShow, line: string, value?: string)}<Cell icon="tv" label={one.part.title} {line} long {value} opens onclick={() => onopen(one.id)} />{/snippet}

<Stack>
  {#if splits.likely.length}<Cells title="May belong together">{#each splits.likely as one (one.id)}{@render line(one, `${placeOf(one)} of ${one.root.title}`)}{/each}</Cells>{/if}
  {#each byRoot(splits.linked) as { id, title, all } (id)}<Cells {title}>{#each all as one (one.id)}{@render line(one, placeOf(one), wordOf(one.shown))}{/each}</Cells>{/each}
  {#if splits.loose.length}<Cells title="TMDB doesn’t have">
    {#each splits.loose as one (`${one.showId} ${one.season}`)}<Cell icon="find" label={one.title} line={looseLine(one)} opens={!still} onclick={still ? undefined : () => onopen(`new/${one.showId}/${one.season}`)} />{/each}
  </Cells>{/if}
  <Cells label="Link two shows" message="For a season that TMDB keeps as a show of its own. Coast links those it is sure of by itself.">
    {#if still}<Cell icon="check" label={splits.linked.length ? 'All of them are here' : 'None so far'} />{:else}<Cell icon="plus" label="Link two shows" opens onclick={() => onopen('new')} />{/if}
  </Cells>
</Stack>
