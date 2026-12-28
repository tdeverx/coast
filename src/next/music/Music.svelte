<!-- The page of an album or an artist. A song leads to the album it is on. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { Page } from 'coastal';
  import type { MusicAnswer } from '#lib/music/pages.js';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import { Known } from '../card/known.svelte';
  import { Asked } from '../makers/asked.svelte';
  import Lost from '../makers/Lost.svelte';
  import Album from './Album.svelte';
  import Artist from './Artist.svelte';
  let { id, onname }: { id: string; /** Hears what it is about, for the name of the tab. */ onname?: (name: string) => void } = $props();
  const known = new Known(() => ({ friends: !!page.data.capabilities.social, taste: !!page.data.experimentalCardTasteScores && !!page.data.tastePublication, scope: contentRevisionKey(page.data, ['social']) }));
  $effect(() => known.stop);
  const asked = $derived.by(() => { const path = `music/${id}/page`; return untrack(() => new Asked<MusicAnswer>(path)); });
  const revision = $derived(contentRevisionKey(page.data, ['tracking']));
  // What changes while someone is here, like how often it was played, is asked for again behind what is shown.
  $effect(() => { const mine = asked; void revision; untrack(() => void mine.load(mine.stage === 'ready')); return mine.stop; });
  const answer = $derived(asked.answer);
  $effect(() => {
    if (!answer) return;
    if (answer.kind === 'track') void goto(`/music/work/${answer.album}`, { replaceState: true });
    else { const { name } = answer; untrack(() => onname?.(name)); }
  });
</script>

{#snippet lost()}<Lost stage={asked.stage === 'ready' ? 'loading' : asked.stage} what="music" onretry={() => asked.load()} />{/snippet}

{#if answer?.kind === 'album'}<Album album={answer} {known} />
{:else if answer?.kind === 'artist'}<Artist artist={answer} {known} />
{:else}<Page hero={lost} />{/if}
