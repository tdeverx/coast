<!-- Subtitles Coast downloaded into this Jellyfin that never loaded for anyone, each to take out again. Nothing stands here while there are none. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Cell, Cells } from 'coastal';
  import type { listFailedSubtitleDownloads } from '#lib/playback/subtitles.server.js';
  import { api } from '#lib/ui/client.js';
  import { asker } from '../../ask.svelte';
  import { told } from '../../notes/told';
  import { Reading } from './reading.svelte';
  let { id, still }: { /** Which Jellyfin. */ id: string; /** Only to look at. */ still: boolean } = $props();
  type One = Awaited<ReturnType<typeof listFailedSubtitleDownloads>>[number];
  const path = untrack(() => `providers/${id}/subtitle-review`), broken = new Reading<One[]>(path);
  $effect(() => untrack(() => void broken.load()));
  let busy = $state<string>();
  const keyOf = ({ itemId, sourceId, fingerprint }: One) => `${itemId} ${sourceId} ${fingerprint}`;
  const take = async (one: One) => {
    const { itemId, sourceId, fingerprint } = one;
    busy = keyOf(one);
    try { await api(path, { itemId, sourceId, fingerprint }); told.say({ icon: 'check', tone: 'success', title: 'Subtitle deleted', line: one.title }); await broken.load(true); } catch (cause) { told.say({ icon: 'warning', tone: 'danger', title: 'The subtitle is still there', line: cause instanceof Error ? cause.message : undefined }); } finally { busy = undefined; }
  };
  const ask = (one: One) => { asker.now = { title: 'Delete this subtitle?', message: `${one.label} of ${one.title} is deleted from Jellyfin. This can’t be undone.`, yes: 'Delete', danger: true, run: () => void take(one) }; };
</script>

{#if broken.now?.length}<Cells title="Subtitles that don’t load" message="Coast downloaded them, and they never worked for anyone.">
  {#each broken.now as one (keyOf(one))}
    {#snippet menu()}<Cell icon="trash" label="Delete it" danger onclick={() => ask(one)} />{/snippet}
    <Cell icon="subtitles" label={one.title} line={one.label} busy={busy === keyOf(one)} menu={still ? undefined : menu} />
  {/each}
</Cells>{/if}
