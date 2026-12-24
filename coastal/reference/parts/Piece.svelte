<!-- One piece on a page of its own: alive in the middle with its options beside it, and under it how it is written, every look and its docs. -->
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
  import Looks from './Looks.svelte';
  import Values from './Values.svelte';
  let { reference, entry, small }: { reference: Reference; entry: Entry; /** The side goes over the page. */ small: boolean } = $props();
  const about = $derived(aboutOf(entry)), given = $derived(reference.given(entry)), Example = $derived(examples[entry.name]?.default);
  const behind = $derived(titles.find(({ id }) => id === reference.background)?.wide), pattern = $derived(reference.background === 'pattern' ? reference.pattern : undefined);
  /** As wide as there is room, for a piece with a screen of its own. */
  const WHOLE = 1400;
</script>

{#snippet options()}<Knobs {reference} {entry} {small} />{/snippet}
{#snippet words()}<Title name={entry.name} />{#if entry.about}<Text long as="p" role="read" lines={3}>{entry.about}</Text>{/if}{/snippet}
{#snippet hero()}
  <Studio id={entry.id} title={entry.name} art={behind} {pattern} open={reference.open} onbeside={(beside) => reference.hear(entry, beside)} wide={about.wide} width={reference.width ?? (about.screen ? WHOLE : undefined)} options={settable(entry) ? options : undefined} {words}>
    {#snippet children(half)}{#key reference.again}
      {#if about.screen}<Screen fit={half} src={screenOf(entry.name, given)} label={entry.name} />{:else if Example}<Example options={given} change={(name, value) => reference.change(entry, name, value)} />{/if}
    {/key}{/snippet}
  </Studio>
{/snippet}

<Page hero={entry.knobs ? hero : undefined} aside={reference.open}>
  {#if entry.knobs}
    <Section title="Use" list="whole"><Code text={written(entry, given)} /><Docs blocks={entry.docs} /></Section>
    {#if !about.screen}<Section title="Side by side" list="whole"><Stack gap="section"><Looks {entry} /></Stack></Section>{/if}
    {#if entry.knobs.length}<Section title="Options" list="whole"><Given {entry} /></Section>{/if}
    <Section title="Where it is" list="whole"><Stack across="columns">
      <Cells title="In the kit"><Cell icon="file" label={entry.file!} /></Cells>
      {#each [{ title: 'Made of', all: entry.made }, { title: 'Used in', all: entry.used }] as { title, all } (title)}
        {#if all?.length}<Cells {title}>{#each all as name (name)}<Cell label={name} opens href="#{name.toLowerCase()}" />{/each}</Cells>{/if}
      {/each}
    </Stack></Section>
  {:else}
    <Section title={entry.name} list="whole">
      {#if entry.about}<Text long as="p" role="read">{entry.about}</Text>{/if}
      {#if entry.values}<Values values={entry.values} />{/if}
      <Docs blocks={entry.docs} />
    </Section>
  {/if}
</Page>
