<!-- What was watched on the server lately, by whom and when, the newest first. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Cell, Cells } from 'coastal';
  import { seen } from '../../people/access';
  import type { Running } from './running.svelte';
  import Until from './Until.svelte';
  import { faceOf, type Watching } from './watching.svelte';
  let { running, watching }: { running: Running; watching: Watching } = $props();
  const { before } = $derived(watching);
  $effect(() => untrack(() => running.look(before)));
</script>

<Until stage={before.stage} what="This" again={() => void before.load()}>
  <Cells label="Watched lately">
    {#each before.all as one (one.id)}<Cell icon={one.mediaType === 'Book' ? 'book' : 'play'} label={[one.title, one.episode].filter(Boolean).join(' ')} line={[faceOf(one).name, one.device ?? one.client].filter(Boolean).join(', ')} value={seen(one.lastSeenAt)} />
    {:else}<Cell icon="moon" label="Nothing yet" />{/each}
    {#if before.next}<Cell icon="down" label="Show more" busy={before.busy} onclick={before.more} />{/if}
  </Cells>
</Until>
