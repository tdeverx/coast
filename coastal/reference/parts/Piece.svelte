<!-- One piece on a page of its own: alive in the middle with its options beside it, or in its place how it is written, its options to read and its docs. -->
<script lang="ts">
  import { Cell, Cells, Page, Section, Stack, Text, Title } from '../../index';
  import { Studio } from '../../studio';
  import Screen from '../../tools/Screen.svelte';
  import { examples } from '../examples';
  import { titles } from '../made-up';
  import type { Entry } from '../read';
  import { aboutOf, screenOf, settable, written, type Reference } from '../state.svelte';
  import Code from './Code.svelte';
  import Docs from './Docs.svelte';
  import Given from './Given.svelte';
  import Knobs from './Knobs.svelte';
  import Values from './Values.svelte';
  let { reference, entry, small }: { reference: Reference; entry: Entry; /** The side goes over the page. */ small: boolean } = $props();
  const about = $derived(aboutOf(entry)), given = $derived(reference.given(entry)), Example = $derived(examples[entry.name]?.default);
  const behind = $derived(titles.find(({ id }) => id === reference.background)?.wide), pattern = $derived(reference.background === 'pattern' ? reference.pattern : undefined);
  /** As wide as there is room, for a piece with a screen of its own. */
  const WHOLE = 1400;
</script>

{#snippet options()}<Knobs {reference} {entry} {small} />{/snippet}
{#snippet words()}<Title name={entry.name} />{#if entry.about}<Text long as="p" role="read" lines={3}>{entry.about}</Text>{/if}{/snippet}
{#snippet docs()}
  <Stack gap="section">
    <Stack>{#if entry.about}<Text long as="p" role="read">{entry.about}</Text>{/if}<Code text={written(entry, given)} /><Docs blocks={entry.docs} /></Stack>
    {#if entry.knobs?.length}<Given {entry} />{/if}
    <Stack across="columns">
      <Cells title="In the kit"><Cell icon="file" label={entry.file!} /></Cells>
      {#each [{ title: 'Made of', all: entry.made }, { title: 'Used in', all: entry.used }] as { title, all } (title)}
        {#if all?.length}<Cells {title}>{#each all as name (name)}<Cell label={name} opens href="#{name.toLowerCase()}" />{/each}</Cells>{/if}
      {/each}
    </Stack>
  </Stack>
{/snippet}

{#if entry.knobs}
  <Studio full id={entry.id} title={entry.name} art={behind} {pattern} open={reference.open} onbeside={(beside) => reference.hear(entry, beside)} wide={about.wide} width={reference.width ?? (about.screen ? WHOLE : undefined)} options={settable(entry) ? options : undefined} {words} {docs} bind:reading={reference.reading}>
    {#snippet children(half)}{#key reference.again}
      {#if about.screen}<Screen fit={half} src={screenOf(entry.name, given)} label={entry.name} />{:else if Example}<Example options={given} change={(name, value) => reference.change(entry, name, value)} />{/if}
    {/key}{/snippet}
  </Studio>
{:else}
  <Page aside={reference.open}>
    <Section title={entry.name} list="whole">
      {#if entry.about}<Text long as="p" role="read">{entry.about}</Text>{/if}
      {#if entry.values}<Values values={entry.values} />{/if}
      <Docs blocks={entry.docs} />
    </Section>
  </Page>
{/if}
