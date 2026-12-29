<!-- 6 and 7. Why a movie is suggested, or why someone does not want it, with what can be changed about it right there. -->
<script lang="ts">
  import { Cell, Cells, Stack, Text } from '../../coastal';
  import Answers from './Answers.svelte';
  import { iconOf, say, word, type Taste } from './taste.svelte';
  import type { Movie } from './titles';
  import type { Trait } from './weigh';
  let { taste, movie, as, onless, onnot }: { taste: Taste; movie: Movie; as: 'why' | 'not'; onless: (trait: Trait) => void; onnot: () => void } = $props();
  const match = $derived(taste.matchOf(movie.id)), reasons = $derived(taste.reasons(movie)), offers = $derived(as === 'not' ? taste.offers(movie) : []);
</script>

{#snippet lines(all: typeof reasons.good)}{#each all as { trait, short, line } (trait)}{#snippet menu()}<Cell heading label={say(trait)} /><Answers {taste} {trait} />{/snippet}<Cell icon={iconOf(trait)} label={short} {line} long {menu} />{/each}{/snippet}

<Stack>
  <Stack gap="tight"><Text as="h2" role="title">{movie.name}</Text>{#if as === 'why'}<Text quiet>{match.score === null ? 'No match yet' : `${match.score}% match`}</Text>{:else}<Text quiet>It is gone. This is only if you want less like it.</Text>{/if}</Stack>
  {#if as === 'why'}
    {#if reasons.good.length}<Cells title="Speaks for it">{@render lines(reasons.good)}</Cells>{/if}
    {#if reasons.bad.length}<Cells title="Speaks against it">{@render lines(reasons.bad)}</Cells>{/if}
    <Cells label="What to do about it"><Cell icon="eyeOff" label="Not interested" onclick={onnot} /></Cells>
  {:else}
    <Cells title="Less like this">{#each offers as { trait, gone } (trait)}<Cell icon={iconOf(trait)} label={`Less ${word(trait)}`} line={gone ? `${gone} other ${gone === 1 ? 'suggestion goes' : 'suggestions go'} too` : 'Others move down, none go'} onclick={() => { taste.tell(trait, -1); onless(trait); }} />{/each}</Cells>
  {/if}
</Stack>
