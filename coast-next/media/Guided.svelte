<!-- A comic, panel by panel, on the whole screen. -->
<script lang="ts">
  import { Button, Dock, Panels, Stage, stepsOf, Surface, Text } from '../../coastal';
  import { comic } from './data';
  let { onclose }: { onclose: () => void } = $props();
  const steps = stepsOf(comic.pages);
  let at = $state(1), whole = $state(false), panels = $state<ReturnType<typeof Panels>>();
</script>

<svelte:window onkeydown={(event) => { const by = { ArrowRight: 1, ArrowLeft: -1 }[event.key]; if (by && event.target === document.body) panels?.go(by); }} />
<Stage label={comic.name} {onclose}>
  <Panels label={comic.name} pages={comic.pages} bind:at {whole} bind:this={panels} />
</Stage>
<Dock at="top">{#snippet end()}<Surface fit><Button bare icon="left" label="Panel before" disabled={!at} onclick={() => panels?.go(-1)} /><Text counts>{`Page ${steps[at]!.page + 1} of ${comic.pages.length}`}</Text><Button bare icon="layers" label="The whole page" pressed={whole} onclick={() => (whole = !whole)} /><Button bare icon="right" label="Next panel" disabled={at === steps.length - 1} onclick={() => panels?.go(1)} /></Surface>{/snippet}</Dock>
