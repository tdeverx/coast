<!-- The library's places as a row, in the look of the networks and studios: each type, and then the genres, studios and networks. All of them open in the search, a step in. -->
<script lang="ts">
  import { Section, World } from 'coastal';
  import { picturesOf } from '../pictures';
  import { useBar } from '../search/bar.svelte';
  let { onnear, onfilled }: { onnear?: () => void; /** Hears whether the library has anything in it, once that is known. */ onfilled?: (filled: boolean) => void } = $props();
  const bar = useBar();
  let counted = $state(false);
  $effect(() => { void bar.count().finally(() => { counted = true; }); void bar.chart(); });
  /** by hand: what one of each is called, as a type is named after many */
  const said: Record<string, string> = { music: 'albums' };
  const types = $derived(bar.places.flatMap((place) => { const sum = place.type && bar.counts[place.type]; return sum?.total ? [{ place, many: sum.total, arts: (sum.covers ?? []).flatMap((cover) => picturesOf(cover, false).slice(0, 1)) }] : []; }));
  const lists = $derived(bar.lists.filter(({ arts }) => arts.length > 1));
  $effect(() => { if (types.length || counted) onfilled?.(types.length > 0); });
</script>

{#if types.length}
  <Section title="Library" steps {onnear}>
    {#each types as { place, many, arts } (place.id)}<World as="wall" name={place.name} line={`${many} ${said[place.id] ?? place.name.toLowerCase()}`} {arts} onclick={() => bar.find(`in-${place.id}`)} />{/each}
    {#each lists as { id, name, line, arts } (id)}<World as="wall" {name} {line} {arts} onclick={() => bar.find(id)} />{/each}
  </Section>
{/if}
