<!-- One piece on a page of its own: alive in the middle, the way its options are set, and under it how it is written, every look and its docs. -->
<script lang="ts">
  import { Cell, Cells, Section, Stack, Text } from '../../index';
  import type { Entry } from '../read';
  import { aboutOf, written, type Reference } from '../state.svelte';
  import Code from './Code.svelte';
  import Docs from './Docs.svelte';
  import Looks from './Looks.svelte';
  import Stage from './Stage.svelte';
  import Values from './Values.svelte';
  let { reference, entry, away }: { reference: Reference; entry: Entry; /** What is shown stands above its options instead. */ away: boolean } = $props();
  const about = $derived(aboutOf(entry)), given = $derived(reference.given(entry));
</script>

<Section title={entry.name} list="whole">
  {#if entry.knobs}<Stage {reference} {entry} {away} />{/if}
  {#if entry.about}<Text long as="p" role="read">{entry.about}</Text>{/if}
  {#if entry.values}<Values values={entry.values} />{/if}
  {#if entry.knobs}<Code text={written(entry, given)} />{:else}<Docs blocks={entry.docs} />{/if}
</Section>
{#if entry.knobs}
  {#if !about.screen}<Section title="Side by side" list="whole"><Stack gap="section"><Looks {entry} /></Stack></Section>{/if}
  <Section title="Use" list="whole"><Docs blocks={entry.docs} /></Section>
  {#if entry.knobs.length}<Section title="Options" list>
    {#each entry.knobs as { name, type, required, fallback, note } (name)}<Stack gap="tight"><Text>{name}</Text><Text long as="p" role="small" quiet>{type}{required ? ', required' : fallback ? `, ${fallback} without it` : ''}</Text>{#if note}<Text long as="p" role="small" quiet>{note.replaceAll('`', '')}</Text>{/if}</Stack>{/each}
  </Section>{/if}
  <Section title="Where it is" list>
    <Cells title="In the kit"><Cell icon="file" label={entry.file!} /></Cells>
    {#each [{ title: 'Made of', all: entry.made }, { title: 'Used in', all: entry.used }] as { title, all } (title)}
      {#if all?.length}<Cells {title}>{#each all as name (name)}<Cell label={name} opens href="#{name.toLowerCase()}" />{/each}</Cells>{/if}
    {/each}
  </Section>
{/if}
