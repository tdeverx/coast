<!-- As it is in the app now, to compare with: the queue in boxes, the rest as menus. -->
<script lang="ts">
  import { Cell, Cells, Divider, Scroll, Stack } from '../../coastal';
  import type { Demo } from './demo.svelte';
  let { demo }: { demo: Demo } = $props();
</script>

<Stack>
  <Scroll label="Queue"><Cells material="fill" label="Queue">{#each demo.items as one (one.id)}
    {#snippet does()}<Cell icon="play" label="Play" onclick={() => demo.play(one.id)} /><Cell icon="left" label="Move earlier" onclick={() => demo.move(one.id, -1)} /><Cell icon="right" label="Move later" onclick={() => demo.move(one.id, 1)} /><Divider /><Cell icon="minus" label="Take out" danger onclick={() => demo.out(one.id)} />{/snippet}
    <Cell label={one.name} pressed={demo.state(one) === 'now'} disabled={demo.who === 'guest'} menu={demo.who === 'host' ? does : undefined} onclick={demo.who === 'host' ? undefined : () => demo.play(one.id)} />
  {/each}</Cells></Scroll>
  <Cells material="fill"><Cell icon="play" label="Play saved queue" onclick={() => demo.start(demo.what)} /></Cells>
</Stack>
