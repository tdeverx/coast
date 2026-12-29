<!-- 5. Rate what you know, and say whether what Coast makes of it is right. -->
<script lang="ts">
  import { Button, Card, Cell, Cells, Empty, Page, Rating, Section, Stack } from '../../coastal';
  import { answerOf, artOf, word, type Taste } from './taste.svelte';
  import { movies } from './titles';
  import type { Trait } from './weigh';
  let { taste }: { taste: Taste } = $props();
  let wrong = $state.raw<Trait[]>([]);
  const guesses = $derived(taste.guesses.filter(({ trait }) => !wrong.includes(trait)));
  /** One from everywhere, so a few already say a lot. */
  const ask = ['spirited-away', 'saw', 'the-avengers', 'notting-hill', 'knives-out', 'dune', 'hereditary', 'toy-story', 'goodfellas', 'your-name', 'la-la-land', 'saving-private-ryan', 'superbad', 'the-matrix', 'moonlight', 'my-neighbor-totoro', 'the-conjuring', 'interstellar'].map((id) => movies.find((one) => one.id === id)!);
</script>

<Page>
  <Section title="What Coast makes of it" list="whole">
    {#if guesses.length}<Cells label="What Coast makes of it">{#each guesses as { trait, how, line, many } (trait)}
      <Cell icon={answerOf(how).icon} label={`You ${answerOf(how).label.toLowerCase()} ${word(trait)}`} line={`From ${many} you rated, like ${line}`}><Button bare size="small" icon="check" label="That is right" onclick={() => taste.tell(trait, how)} /><Button bare size="small" icon="close" label="That is wrong" onclick={() => (wrong = [...wrong, trait])} /></Cell>
    {/each}</Cells>{:else}<Empty icon="sparkle" title="Nothing yet" line="Rate a few of these, and what they have in common comes here." />{/if}
  </Section>
  <Section title="Do you know these?" list="cards">{#each ask as { id, name } (id)}
    {@const given = taste.person.rated[id] ?? 0}
    <Stack gap="nest"><Card {name} art={artOf(id)} /><Rating label={`Your rating for ${name}`} value={given} onchange={(value) => taste.rate(id, value)} /></Stack>
  {/each}</Section>
</Page>
