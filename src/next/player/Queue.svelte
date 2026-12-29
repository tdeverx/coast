<!-- What comes one after the other, in the pill that holds the controls: it goes there as the `row` of a page. Whoever may change it moves what is still to come, takes it out or adds to it. -->
<script lang="ts">
  import { Button, Cell, Divider, Lane } from 'coastal';
  import AddFilms from './AddFilms.svelte';
  import AddSongs from './AddSongs.svelte';
  import type { Playback } from './playback.svelte';
  let { playback }: { playback: Playback } = $props();
  const queue = $derived(playback.queue), stuck = $derived(playback.engine.savedQueueRestriction);
</script>

{#snippet does(id: string)}
  {#if queue.picks}<Cell icon="play" label="Play" disabled={queue.all.find((one) => one.id === id)?.off} onclick={() => queue.pick(id)} />{/if}
  <Cell icon="minus" label="Take out" danger onclick={() => queue.out(id)} />
{/snippet}
{#snippet more()}
  {#if queue.full}<Cell label="The queue is full" disabled onclick={() => {}} />{:else if queue.song}<AddSongs has={queue.ids} onadd={queue.add} />{:else}<AddFilms has={queue.ids} onadd={queue.add} />{/if}
  {#if queue.song}<Divider /><Cell icon="play" label="Play saved queue" line={stuck} disabled={!!stuck} onclick={queue.saved} />{/if}
{/snippet}

<Lane label="Queue" all={queue.all} now={queue.now} onpick={queue.picks ? queue.pick : undefined} onmove={queue.may ? queue.move : undefined} menu={queue.may ? does : undefined} onback={() => (playback.hands.page = undefined)}>
  {#if queue.may}<Button bare icon="plus" label="Add" menu={more} />{/if}
</Lane>
