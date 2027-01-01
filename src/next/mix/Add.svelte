<!-- What can go in the mix: only what someone has seen to the end, what they saw last first. A press puts it in or takes it out, and nothing moves meanwhile. -->
<script lang="ts">
  import { Card, Empty, Section, Waiting } from 'coastal';
  import Trouble from '../Trouble.svelte';
  import { shownOf } from '../titles';
  import { Adding, flips } from './adding.svelte';
  import { own } from './own.svelte';
  const adding = new Adding();
  $effect(() => { void adding.next(); if (!own.all) void own.read(); });
</script>

{#snippet waits()}<Waiting as="tiles" many={3} />{/snippet}
{#snippet nothing()}<Empty icon="antenna" title="Nothing seen to the end yet" line="Movies and whole seasons you finish can go in your mix." />{/snippet}
{#snippet away()}<Trouble what="What you have seen" onretry={() => void adding.next()} />{/snippet}

<Section title="Seen to the end" list="cards" alone instead={adding.items?.length ? undefined : adding.failed ? away : adding.items ? nothing : waits} onend={adding.more ? () => void adding.next() : undefined}>
  {#each adding.items ?? [] as item (item.id)}{@const title = shownOf(item)}<Card caption name={title.name} art={title.talls} line={item.kind === 'movie' ? 'Movie' : 'Show'} picked={own.has.has(item.id)} onclick={() => flips(item.id)} />{/each}
</Section>
