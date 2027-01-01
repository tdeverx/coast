<!-- All five takes under each other, each as two pictures of itself, where clubs live and what one opens with, and what it is good for. A press on a picture goes there. -->
<script lang="ts">
  import { Card, Page, Section, Stack, Text } from '../../coastal';
  import { app } from './app.svelte';
  import { shots } from './club.svelte';
  import { takes } from './takes';
</script>

<Page>
  {#each takes as take (take.no)}
    <Section title={`${take.no}. ${take.name}`} list="cards">
      <Card shape="wide" caption name={take.place} line="Where clubs live" art={shots[take.no]} onclick={() => app.go(take.no)} />
      <Card shape="wide" caption name={take.first} line="What a club opens with" art={shots[`${take.no}-club`]} onclick={() => { app.go(take.no); app.open(app.club); }} />
      <Stack><Stack gap="tight"><Text>Good for</Text><Text as="p" quiet>{take.suits}</Text></Stack><Stack gap="tight"><Text>The catch</Text><Text as="p" quiet>{take.costs}</Text></Stack></Stack>
    </Section>
  {/each}
</Page>
