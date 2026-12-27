<!-- All there is to know about where a title stands: why, what comes before it, what it leads to, and who comes over. -->
<script lang="ts">
  import { Cell, Cells, Stack, Text } from '../../coastal';
  import Does from './Does.svelte';
  import Titled from './Titled.svelte';
  import { reason, tall, type Title, type Verse } from './universe.svelte';
  let { verse, title }: { verse: Verse; title: Title } = $props();
  const at = $derived(verse.line.indexOf(title)), before = $derived(verse.line[at - 1]), after = $derived(verse.line[at + 1]);
  const joins = $derived(verse.joins(title)), routes = $derived(verse.routes.filter(({ list }) => list.includes(title)));
</script>

<Stack gap="section">
  <Stack>
    <Text quiet>{verse.facts(title).join(', ')}</Text>
    <Text as="p" role="read" long>{reason(title)}</Text>
    <Stack across><Does {verse} {title} about={false} /></Stack>
  </Stack>
  {#if at >= 0 && (before || after)}<Stack>
    <Text as="h3" role="title">In this order</Text>
    <Stack across>{#each [before, after] as one (one?.id)}{#if one}<Titled {verse} title={one} line={one === before ? 'Right before' : 'Right after'} />{/if}{/each}</Stack>
  </Stack>{/if}
  {#each joins as { strand, list } (strand.id)}<Stack>
    <Text as="h3" role="title">{strand.name} comes in here</Text>
    <Cells>{#each list.slice(-4) as one (one.id)}<Cell art={tall(one)} label={one.name} line={one.out.slice(0, 4)} value={verse.seen.has(one.id) ? 'Seen' : ''} opens onclick={() => (verse.open = one)} />{/each}</Cells>
  </Stack>{/each}
  {#if routes.length}<Stack>
    <Text as="h3" role="title">Part of</Text>
    <Cells>{#each routes as { value, label, list } (value)}<Cell icon="orbit" {label} value={`${verse.done(list)} of ${list.length}`} pressed={verse.order === value} onclick={() => (verse.order = value)} />{/each}</Cells>
  </Stack>{/if}
</Stack>
