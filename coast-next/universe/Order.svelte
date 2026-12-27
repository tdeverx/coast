<!-- The whole order as a list, by phase or era. What is behind you stands folded on top, so it opens at your place. -->
<script lang="ts">
  import { Cell, Cells, screen, Section, Stack, Text } from '../../coastal';
  import Titled from './Titled.svelte';
  import { tall, type Title, type Verse } from './universe.svelte';
  let { verse }: { verse: Verse } = $props();
  const pick = (title: Title) => { verse.at = title; if (screen.narrow) scrollTo({ top: 0, behavior: 'smooth' }); };
  const now = $derived(verse.parts.findIndex(({ list }) => list.includes(verse.next))), past = $derived(verse.parts.slice(0, now));
</script>

{#snippet lines(list: Title[])}{#each list as title (title.id)}<Titled {verse} {title} place="side" onopen={() => pick(title)} onpoint={(is) => { if (is) verse.at = title; }} />{/each}{/snippet}
{#snippet behind()}<Cells>{#each past as { id, name, list } (id)}<Cell label={name} value={`${verse.done(list)} of ${list.length}`}>{#snippet details()}{#each list as title (title.id)}<Cell art={tall(title)} label={title.name} pressed={verse.seen.has(title.id)} onclick={() => pick(title)} />{/each}{/snippet}</Cell>{/each}</Cells>{/snippet}

{#if past.length}{#if screen.narrow}<Section title="Behind you" list>{@render behind()}</Section>{:else}{@render behind()}{/if}{/if}
{#each verse.parts.slice(now) as { id, name, list } (id)}
  {#if screen.narrow}<Section title={name} list>{@render lines(list)}</Section>
  {:else}<Stack><Stack across spread><Text as="h2" role="title">{name}</Text><Text quiet counts>{verse.done(list)} of {list.length}</Text></Stack><Stack gap="nest">{@render lines(list)}</Stack></Stack>{/if}
{/each}
