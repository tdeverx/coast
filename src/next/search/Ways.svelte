<!--
  The ways to see what someone is at, at the top left: home as For You or what is upcoming, everything else as Discover or as the library. Going from one to the other keeps what it is about.
  Beside it stands the way back to now in what is upcoming. Open, the search takes all of it in.
-->
<script lang="ts">
  import { Button, Group, Segmented } from 'coastal';
  import { useBar } from './bar.svelte';
  let { taken, into }: { taken: boolean; into?: HTMLElement } = $props();
  const bar = useBar(), ways = $derived(bar.thing?.ways ?? []);
</script>

<Group gap="gap">
  <Segmented label="How to see it" options={ways.map(({ value, label, icon }) => ({ value, label, icon }))} bare connected={taken} from={into} bind:value={() => bar.thing?.way ?? '', bar.see} />
  {#if bar.now && bar.away}<Button icon="clock" label="Now" connected={taken} from={into} onclick={bar.now} />{/if}
</Group>
