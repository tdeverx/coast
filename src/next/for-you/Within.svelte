<!-- The episodes of a show, as a row of its own at the foot of the feature it stands on. Without any it is not there. -->
<script module lang="ts">
  import type { MediaView } from '#lib/ui/types.js';
  /** What was read before, so a row someone comes back to is there at once. */
  const read = new Map<string, MediaView[]>();
</script>
<script lang="ts">
  import { untrack } from 'svelte';
  import { page } from '$app/state';
  import { Section, Waiting } from 'coastal';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import Title from '../card/Title.svelte';
  import { seasonName } from '../title/pages';
  import { coast } from '../title/source';
  import { shownOf } from '../titles';
  import { seasonOf } from './within';
  let { show }: { show: string } = $props();
  let list = $state.raw(untrack(() => read.get(show))), failed = $state(false);
  // What someone watched since says where they are in it.
  const did = $derived(contentRevisionKey(page.data, ['tracking']));
  $effect(() => {
    void did;
    const id = show, going = new AbortController();
    coast.episodes(id, going.signal).then((all) => { read.set(id, all); list = all; }, () => { if (!going.signal.aborted) failed = true; });
    return () => going.abort();
  });
  const now = $derived(list && seasonOf(list));
</script>

{#snippet waiting()}<Waiting caption />{/snippet}
{#if now}<Section title={seasonName(now.season)} at={now.at}>{#each now.list as item (item.id)}<Title guide wide caption title={{ ...shownOf(item), line: item.episodeNumber === undefined || item.episodeNumber === null ? undefined : `Episode ${item.episodeNumber}` }} />{/each}</Section>
{:else if !list && !failed}<Section title="Episodes" instead={waiting}>{''}</Section>{/if}
