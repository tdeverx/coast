<!-- 1. The next evening is what the page is about: what is on, when, and who comes. Everything else stands under it as rows. -->
<script lang="ts">
  import { Button, Crowd, Hero, Page, Section, Titled } from '../../coastal';
  import { app } from './app.svelte';
  import { YOU, dated, face, heroOf, weekday, type Club } from './club.svelte';
  import Finished from './Finished.svelte';
  import Nights from './Nights.svelte';
  import People from './People.svelte';
  import Round from './Round.svelte';
  import Votes from './Votes.svelte';
  let { club }: { club: Club } = $props();
  const night = $derived(club.next), coming = $derived(!!night?.coming.includes(YOU));
  const crowd = $derived(club.who.map((name) => { const is = night?.coming.includes(name); return { ...face(name), near: is ? undefined : 0.55, line: is ? 'Coming' : name === YOU ? 'Not yet' : 'Hasn’t said', open: name === YOU && night ? () => club.come(night) : undefined }; }));
</script>

{#snippet hero()}
  <Hero titles={[heroOf(night?.title ?? club.now!, { path: club.name, part: night?.line, facts: night ? [dated(night.days), night.time, `${night.coming.length} coming`] : [club.rhythm], story: club.line })]}>
    {#snippet actions()}
      {#if night}<Button material="clear" icon="check" label="I’m coming" pressed={coming} whenOn={{ label: 'You’re coming' }} onclick={() => club.come(night)} />{:else}<Button material="clear" icon="calendar" label="Plan an evening" onclick={() => {}} />{/if}
      <Button bare material="none" icon="chat" label="Comment" onclick={() => app.talk(club)} /><Button bare material="none" icon="friends" label="Who is in it" onclick={() => { app.beside = 'people'; }} />
    {/snippet}
  </Hero>
{/snippet}
<Page {hero}>
  {#if night}<Section title={`Who is coming on ${weekday(night.days)}`} list="whole"><Crowd label="Who is coming" people={crowd} /></Section>{/if}
  <Nights {club} title="After that" from={1} />
  <Round {club} />
  <Votes {club} />
  <Finished {club} />
</Page>
