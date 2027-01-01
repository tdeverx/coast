<!-- All of them at once, by number. A press on a picture goes there. -->
<script lang="ts">
  import { Card, Page, Section } from '../../coastal';
  import { app } from './app.svelte';
  import { takes } from './takes';
  import { shots } from './taste.svelte';
  const ready = takes.filter(({ no }) => no !== 6 && no !== 7), waits = takes.filter(({ no }) => no === 6 || no === 7);
</script>

<Page>
  <Section title="Joined from what you liked" list="cards"><Card shape="wide" caption name="You and a friend" line="The top of 3, then 5, 2 and 6, most alike first" art={shots.joined} onclick={() => app.go('joined')} /><Card shape="wide" caption name="Friends" line="The rows it gets from 7" art={shots.friends} onclick={() => app.go('friends')} /></Section>
  <Section title="Coast has the numbers" list="cards">{#each ready as take (take.no)}<Card shape="wide" caption name={`${take.no}. ${take.name}`} line={take.first} art={shots[take.no]} onclick={() => app.go(String(take.no))} />{/each}</Section>
  <Section title="Waits for the stats in 0.15" list="cards">{#each waits as take (take.no)}<Card shape="wide" caption name={`${take.no}. ${take.name}`} line={take.first} art={shots[take.no]} onclick={() => app.go(String(take.no))} />{/each}</Section>
  <Section title="The way in" list="cards"><Card shape="wide" caption name="Their profile" line="“82% alike” is there today. It becomes the door" art={shots.profile} onclick={() => app.go('profile')} /></Section>
</Page>
