<!-- Who watches right now, each with what is known of it. On Backstage's first page and under what goes on. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Cell, Cells } from 'coastal';
  import { artOf } from './art';
  import type { Running } from './running.svelte';
  import { faceOf, wayOf, type Stream } from './watching.svelte';
  let { running, may, onopen }: { running: Running; may: (address: string) => boolean; onopen: (address: string) => void } = $props();
  const { watching } = $derived(running), { now } = $derived(watching);
  $effect(() => untrack(() => watching.watch(running.look)));
  /** The server still calls them jobs, which is what they are called in the classic pages. */
  const plain = (message: string) => message.replace(' in Jobs', '').replace('in the Server streams job schedule', 'for Server streams');
  const line = (one: Stream) => [faceOf(one).name, one.device ?? one.client].filter(Boolean).join(', ');
</script>

<Cells title="Watching now">
  {#each now.all as one (one.id)}<Cell icon={one.mediaType === 'Book' ? 'book' : 'play'} art={artOf(one)} label={[one.title, one.episode].filter(Boolean).join(' ')} line={line(one)} bind:open={() => watching.open === one.id, (on) => (watching.open = on ? one.id : undefined)}>{#snippet details()}
    <Cell icon="user" label="Who" value={faceOf(one).name} />
    <Cell icon="tv" label="On" value={wayOf(one)} />
    <Cell icon={one.paused ? 'pause' : 'play'} label={one.paused ? 'Paused' : 'Plays'} value={one.progress === null ? undefined : `${Math.round(one.progress * 100)}% in`} />
    <Cell icon="broadcast" label="How" value={[one.method, one.bitrate && `${one.bitrate} Mb/s`].filter(Boolean).join(', ') || undefined} />
    {#if one.sharing}<Cell icon="link" label={`Shared by ${one.sharing.creator}`} value={`${one.sharing.estimated ? 'About ' : ''}${one.sharing.viewers} watching`} />{/if}
  {/snippet}</Cell>
  {:else}{#if now.stage === 'failed'}<Cell icon="retry" label="Try again" line="Coast did not answer" onclick={() => void now.load()} />{:else}<Cell icon="moon" label={now.stage === 'loading' ? 'Looking' : 'Nobody'} busy={now.stage === 'loading'} />{/if}{/each}
  {#each now.issues as one, i (i)}<Cell icon="warning" tone="warning" label={one.server} line={plain(one.message)} long opens={may('automations')} onclick={may('automations') ? () => onopen('automations/streams') : undefined} />{/each}
</Cells>
