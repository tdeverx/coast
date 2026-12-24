<!-- One piece on a page of its own: alive, with what its options are set to, every look, and its docs. -->
<script lang="ts">
  import { Section, Stack, Text } from '../../index';
  import Screen from '../../tools/Screen.svelte';
  import { examples } from '../examples';
  import type { Entry } from '../read';
  import { aboutOf, screenOf, written, type Reference } from '../state.svelte';
  import Code from './Code.svelte';
  import Docs from './Docs.svelte';
  import Looks from './Looks.svelte';
  import Values from './Values.svelte';
  let { reference, entry }: { reference: Reference; entry: Entry } = $props();
  const about = $derived(aboutOf(entry)), given = $derived(reference.given(entry)), Example = $derived(examples[entry.name]?.default);
  let screen = $state(innerWidth);
</script>

<svelte:window bind:innerWidth={screen} />
<Section title={entry.name} list="whole">
  {#if entry.about}<Text long as="p" quiet>{entry.about}</Text>{/if}
  {#if entry.values}<Values values={entry.values} />{/if}
  {#if entry.knobs}
    {#if about.screen}<Stack>{#if screen > 640}<Screen src={screenOf(entry.name, given)} label={entry.name} />{/if}<Screen phone src={screenOf(entry.name, given)} label="{entry.name} on a phone" /></Stack>
    {:else if Example}<Stack across={about.wide ? 'columns' : 'wrap'}><Example options={given} change={(name, value) => reference.change(entry, name, value)} /></Stack>{/if}
    <Code text={written(entry, given)} />
  {:else}<Docs blocks={entry.docs} />{/if}
</Section>
{#if entry.knobs}
  {#if !about.screen}<Section title="Side by side" list="whole"><Stack gap="section"><Looks {entry} /></Stack></Section>{/if}
  <Section title="Use" list="whole"><Docs blocks={entry.docs} /></Section>
  {#if entry.knobs.length}<Section title="Options" list>
    {#each entry.knobs as { name, type, required, fallback, note } (name)}<Stack gap="tight"><Text>{name}</Text><Text long as="p" role="small" quiet>{type}{required ? ', required' : fallback ? `, ${fallback} without it` : ''}</Text>{#if note}<Text long as="p" role="small" quiet>{note.replaceAll('`', '')}</Text>{/if}</Stack>{/each}
  </Section>{/if}
{/if}
