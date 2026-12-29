<!-- What there is to know about it: the whole story, as the top only has room for its first lines, what everyone gave it, and what is always true. -->
<script lang="ts">
  import { page } from '$app/state';
  import { Cell, Cells, Rating, Section, Swap, Text } from 'coastal';
  import { canOf } from '../card/menu/can';
  import TitleMenu from '../card/menu/TitleMenu.svelte';
  import type { Is } from './sheet';
  let { one, onnear }: { one: Is<'about'>; onnear?: () => void } = $props();
  const can = $derived(canOf(page.data)), { story, rates, scores = [], reviews = [], details = [] } = $derived(one);
</script>

{#snippet said()}{#each reviews as { id, by, says, value, href } (id)}<Cell label={by} line={says} long {value} {href} away={!!href} />{/each}{/snippet}

<Section title="About" list {onnear}>
  {#if story}<Swap id={one.id} what={story}>{#snippet children(story)}<Text as="p" role="read">{story}</Text>{/snippet}</Swap>{/if}
  {#if rates || scores.length || reviews.length}
    <Cells label="Ratings">
      {#if rates}<TitleMenu title={rates.title} now={rates.facts} {can}>{#snippet children(_menu, _behind, _request, it)}{#if it && can.rate}<Cell icon="star" label="You"><Rating value={rates.facts.rating ?? 0} disabled={it.working} onchange={(rating) => it.rate(rating || null)} /></Cell>{/if}{/snippet}</TitleMenu>{/if}
      {#each scores as { from, value, href } (from)}<Cell icon="globe" label={from} {value} {href} away={!!href} />{/each}
      {#if reviews.length}<Cell icon="chat" label="Reviews" value={String(reviews.length)} details={said} />{/if}
    </Cells>
  {/if}
  {#if details.length}<Cells label="Details">{#each details as line, i (i)}<Cell {...line} />{/each}</Cells>{/if}
</Section>
