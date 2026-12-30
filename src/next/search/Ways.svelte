<!--
  Home has For You, Friends and Upcoming. The other places have Discover and Library.
  Beside it stands the way back to now in what is upcoming. Open, the search takes all of it in.
-->
<script lang="ts">
  import { Button, Group, Segmented } from 'coastal';
  import { useBar } from './bar.svelte';
  let { taken, into, room = Infinity }: {
    taken: boolean;
    into?: HTMLElement;
    /** How wide all of the search can be, in px. */
    room?: number;
  } = $props();
  /** by hand: how wide it is with the way back to now, said in a word, and as its icon alone. With less room than that a hand on the page is the way back, or the search would end up under what stands on the right. */
  const NOW = { word: 300, icon: 252 };
  const bar = useBar(), ways = $derived(bar.thing?.ways ?? []);
</script>

<Group gap="gap">
  <Segmented label="How to see it" options={ways.map(({ value, label, icon }) => ({ value, label, icon }))} bare connected={taken} from={into} bind:value={() => bar.thing?.way ?? '', bar.see} />
  {#if bar.now && bar.away && room >= NOW.icon}<Button icon="clock" label="Now" bare={room < NOW.word} connected={taken} from={into} onclick={bar.now} />{/if}
</Group>
