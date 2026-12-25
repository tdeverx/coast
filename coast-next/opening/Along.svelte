<!-- What there is to go on to, small: the row a title came from, or the season an episode is in. As a strip along the foot, or as a list down the left. -->
<script lang="ts">
  import { Card, Cell, Cells, Section, Stack, Swap, Text } from '../../coastal';
  import { smallOf } from '../search/brain/library';
  import { episodeOf, titleOf, type Going, type Step } from './going.svelte';
  let { step, going, down = false }: { step: Step; going: Going; /** A list, one under the other. */ down?: boolean } = $props();
  const at = $derived(episodeOf(step));
  const what = $derived(at
    ? { id: at.season.id, name: `${titleOf(step.id).name}, ${at.season.name.toLowerCase()}`, at: at.at, all: at.season.episodes.map((one, i) => ({ id: one.id, name: one.name, line: `Episode ${i + 1}`, art: one.art })) }
    : { id: step.name + step.row.length, name: step.name || 'You are here', at: Math.max(0, step.row.indexOf(step.id)), all: step.row.map(titleOf).map((one) => ({ id: one.id, name: one.name, line: one.kind === 'show' ? 'Series' : 'Film', art: smallOf(one) })) });
  const now = $derived(step.episode ?? step.id);
  const to = (id: string) => { if (id === now) return; const all = what.all.map((one) => one.id); going.step(all.indexOf(id) - all.indexOf(now)); };
</script>

{#if down}
  <Swap id={what.id} {what} by="push">{#snippet children(what)}
    <Stack>
      <Text as="h2" role="title">{what.name}</Text>
      <Cells label={what.name}>{#each what.all as one (one.id)}<Cell art={one.art} label={one.name} line={one.line} pressed={one.id === now} onclick={() => to(one.id)} />{/each}</Cells>
    </Stack>
  {/snippet}</Swap>
{:else}
  <Section title={what.name} shown={what.id} at={what.at}>{#snippet children()}{#each what.all as one (one.id)}<Card shape="wide" name={one.name} art={one.art} badges={one.id === now ? [{ id: 'here', icon: 'eye', bare: true, label: 'Shown above' }] : []} corners={{ 'top-right': ['here'] }} onclick={() => to(one.id)} />{/each}{/snippet}</Section>
{/if}
