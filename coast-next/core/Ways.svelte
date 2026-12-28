<!--
  The ways to see what someone is at, at the top left: home as For You or what is upcoming, everything else as Discover or as the library. Going from one to the other keeps what it is about.
  Beside it stands the way back to now in what is upcoming. Open, the search takes all of it in.
-->
<script lang="ts">
  import { Button, Group, Segmented } from '../../coastal';
  import { useCore } from './core.svelte';
  let { taken, into }: { taken: boolean; into?: HTMLElement } = $props();
  const core = useCore();
</script>

<Group gap="gap">
  <Segmented label="How to see it" options={core.written ? core.ways.map(({ value, label }) => ({ value, label })) : core.ways} bare={!core.written} connected={taken} from={into} bind:value={() => core.way ?? '', core.turn} />
  {#if core.at.page === 'guide' && core.away}<Button icon="clock" label="Now" connected={taken} from={into} onclick={() => core.toNow()} />{/if}
</Group>
