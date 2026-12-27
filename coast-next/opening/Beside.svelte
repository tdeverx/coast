<!-- A title in the side, next to the page it came from. Each step further in slides over the one before, as in the hub. -->
<script lang="ts">
  import { Button, Side, Stack, Text, type SidePage } from '../../coastal';
  import type { Pick } from '../title/play';
  import type { Title } from '../search/brain/library';
  import Doings from './Doings.svelte';
  import { nameOf, titleOf, type Going, type Step } from './going.svelte';
  import { leadOf } from './leads';
  import Rest from './Rest.svelte';
  let { going, onplay }: { going: Going; onplay: (title: Title, pick?: Pick, start?: boolean) => void } = $props();
  const layer = $derived(going.in('side')), first = $derived(layer?.steps[0]), last = $derived(layer?.steps.at(-1));
  /** Those that leave go on showing what they were. */
  const known = new Map<string, Step>();
  const asPage = (step: Step): SidePage => { const id = String(step.key); known.set(id, step); return { id, title: nameOf(step), art: [leadOf(step).art].flat()[0], content }; };
  // What it showed stays until it is out of sight.
  let shown = $state.raw<{ page?: SidePage; deeper?: SidePage }>({});
  $effect.pre(() => { if (first && last) shown = { page: asPage(first), deeper: last === first ? undefined : asPage(last) }; });
</script>

{#snippet content(_: boolean, page: SidePage)}
  {@const step = known.get(page.id)!}
  {@const lead = leadOf(step)}
  <Stack>
    <Text as="p" quiet>{[lead.path, ...(lead.facts ?? [])].filter(Boolean).slice(0, 3).join(', ')}</Text>
    {#if lead.story}<Text as="p" role="read">{lead.story}</Text>{/if}
    <Stack across><Doings {step} {going} {onplay} /></Stack>
  </Stack>
  <Rest {step} {going} {onplay} />
{/snippet}

<Side label={last ? titleOf(last.id).name : 'Title'} open={!!layer} page={shown.page} deeper={shown.deeper} back={layer && layer.steps.length > 1 ? going.back : undefined}>
  {#snippet corner()}<Button bare icon="close" label="Close" onclick={() => layer && going.shut(layer)} />{/snippet}
  {#snippet children()}{/snippet}
</Side>
