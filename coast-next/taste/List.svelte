<!-- 1. Everything someone said, in the sidebar, with what Coast asks about it on top. -->
<script lang="ts">
  import { Button, Cell, Cells, Empty, Field, Stack } from '../../coastal';
  import Line from './Line.svelte';
  import { answers, every, say, word, type Taste } from './taste.svelte';
  let { taste }: { taste: Taste } = $props();
  let query = $state('');
  const found = $derived(query.trim() ? every.filter((trait) => say(trait).toLowerCase().includes(query.trim().toLowerCase())).slice(0, 8) : []);
  const parts = $derived(answers.map((one) => ({ ...one, all: taste.said.filter(([, how]) => how === one.value) })).filter(({ all }) => all.length));
  const more = $derived(every.filter((trait) => !taste.person.said[trait]).slice(0, 5));
</script>

<Stack>
  <Cells label="Add to your taste"><Cell icon="search" label="Find"><Field kind="search" bind:value={query} placeholder="Horror, anime, a director" /></Cell></Cells>
  {#if query.trim()}
    {#if found.length}<Cells label="Found">{#each found as trait (trait)}<Line {taste} {trait} how={taste.person.said[trait]} />{/each}</Cells>{:else}<Empty icon="search" title="Nothing called that" line="Try a genre, a theme, a studio or a director." />{/if}
  {:else}
    {#each taste.now.doubts as { trait, how, many, stars } (trait)}
      <Cells title="Still true?" message="Until you say so, it counts for less."><Cell icon="info" label={`You ${how > 0 ? 'love' : 'dislike'} ${word(trait)}`} line={`But you gave ${many} of them ${stars.toFixed(1)} stars on average`} long />
        <Cell label="Your answer" only><Button size="small" label="Still true" onclick={() => taste.keep(trait)} /><Button size="small" label={how > 0 ? 'Change to dislike' : 'Change to like'} onclick={() => taste.tell(trait, how > 0 ? -1 : 1)} /></Cell></Cells>
    {/each}
    {#each parts as { value, label, all } (value)}<Cells title={label}>{#each all as [trait, how] (trait)}<Line {taste} {trait} {how} />{/each}</Cells>{/each}
    <Cells title="Say something about" message="Only you see this. It is never on your profile.">{#each more as trait (trait)}<Line {taste} {trait} />{/each}</Cells>
  {/if}
</Stack>
