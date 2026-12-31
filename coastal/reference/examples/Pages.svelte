<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true, base: { step: 0, back: false, side: 'down', late: false } };
</script>
<script lang="ts">
  import { Button, Frame, Page, Pages, Section, Stack, Surface, Text, waits } from '../../index';
  import type { Turned } from '../../index';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
  const { step } = $derived(options);
  const go = (by: number, side: Turned['side'] = 'down', late = false) => { change('late', late); if (late) setTimeout(() => change('late', false), waits.leaves); change('back', by < 0); change('side', side); change('step', Math.max(0, step + by)); };
</script>

{#snippet content()}<Pages id={`${step}`} turn={() => ({ back: options.back, side: options.side })} empty={() => options.late}><Page><Section title={`Page ${step + 1}`} list>
  <Stack across><Button icon="left" label="Back" disabled={!step} onclick={() => go(-1, options.side)} /><Button label="Next" onclick={() => go(1)} /><Button label="From the side" onclick={() => go(1, 'right')} /><Button label="Next, still empty" onclick={() => go(1, 'down', true)} /></Stack>
  {#each { length: 6 }, i (i)}<Surface size="row"><Text>{i + 1}</Text></Surface>{/each}
</Section></Page></Pages>{/snippet}
<Frame {content} />
