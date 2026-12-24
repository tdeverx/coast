<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { step: 0 }, with: { by: { picture: true } }, same: ['fit'] };
</script>
<script lang="ts">
  import { Button, Media, Stack, Surface, Swap, Text } from '../../index';
  import { titles } from '../made-up';
  import Plate from '../../tools/Plate.svelte';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
  const { step, picture, ...rest } = $derived(options);
  const now = $derived(titles[step % titles.length]!);
</script>

<Stack>
  {#if picture}<Plate><Swap {...rest} id={now.id} what={now}>{#snippet children(now: (typeof titles)[number])}<Media size="fill" shape="wide" art={now.wide} name={now.name} />{/snippet}</Swap></Plate>
  {:else}<Surface material="glass" shape="round" fit><Swap fit {...rest} id={now.id} what={now}>{#snippet children(now: (typeof titles)[number])}<Text>{now.name}</Text>{/snippet}</Swap></Surface>{/if}
  <Button icon="right" label="Next" onclick={() => change('step', step + 1)} />
</Stack>
