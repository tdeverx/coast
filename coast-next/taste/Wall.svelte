<!-- 2. Every genre and theme as a poster. The answer on top goes for each one that is pressed, pressing it again takes it back. -->
<script lang="ts">
  import { Card, Page, Section, Segmented } from '../../coastal';
  import Answers from './Answers.svelte';
  import { brushes } from './brush';
  import { answerOf, faceOf, groups, say, type Taste } from './taste.svelte';
  import type { Said, Trait } from './weigh';
  let { taste }: { taste: Taste } = $props();
  let brush = $state('2');
  const press = (trait: Trait) => { const how = Number(brush) as Said; taste.tell(trait, taste.person.said[trait] === how ? undefined : how); };
  const badges = (how?: Said) => { if (!how) return []; const { label, icon } = answerOf(how); return [{ id: 'said', label, icon, on: true }]; };
</script>

<Page>
  {#each groups as { name, all }, i (name)}
    {#snippet end()}<Segmented label="What a press says" options={brushes} bind:value={brush} />{/snippet}
    <Section title={name} list="cards" end={i ? undefined : end}>{#each all as trait (trait)}
      {@const how = taste.person.said[trait]}
      {#snippet menu()}<Answers {taste} {trait} />{/snippet}
      <Card name={say(trait)} art={faceOf(trait)} caption badges={badges(how)} corners={{ 'top-left': ['said'] }} {menu} onclick={() => press(trait)} />
    {/each}</Section>
  {/each}
</Page>
