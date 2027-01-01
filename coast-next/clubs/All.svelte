<!-- All of it at once: the way in and the club, then what comes next in five looks, and the five takes it was joined from. A press on a picture goes there. -->
<script lang="ts">
  import { Card, Page, Section } from '../../coastal';
  import { app } from './app.svelte';
  import { shots } from './club.svelte';
  import { joined, looks, takes } from './takes';
</script>

<Page>
  <Section title="Clubs, from what you picked" list="cards">
    <Card shape="wide" caption name="Friends" line="Where every club starts, locked in" art={shots.friends} onclick={app.home} />
    <Card shape="wide" caption name="The club" line={joined.first} art={shots.club} onclick={() => { app.take = joined; app.open(app.club); }} />
  </Section>
  <Section title="What comes next, pick one" list="cards">{#each looks as look (look.no)}<Card shape="wide" caption name={`${look.no}. ${look.name}`} line={look.line} art={shots[`next-${look.no}`]} onclick={() => app.see(look.no)} />{/each}</Section>
  <Section title="The five from before" list="cards">{#each takes as take (take.no)}<Card shape="wide" caption name={`${take.no}. ${take.name}`} line={take.first} art={shots[take.no]} onclick={() => app.go(take.no)} />{/each}</Section>
</Page>
