<!-- A club as one line, as a world is. It opens at now, with the club itself and all it is on. Up is what was: the weeks before, what they finished, and each month with what everyone gave it. Down is what comes: when they meet, and what they vote on. -->
<script lang="ts">
  import { Bubble, Card, Group, Page, Quote, Section, Stack, Stop, Stops } from '../../coastal';
  import { app } from './app.svelte';
  import { YOU, face, lineOf, mean, month, wideOf, type Club, type Done } from './club.svelte';
  import Feature from './Feature.svelte';
  import Next from './Next.svelte';
  import Nights from './Nights.svelte';
  import Round from './Round.svelte';
  import Suggested from './Suggested.svelte';
  import Thing from './Thing.svelte';
  let { club, look, line = $bindable(), away = $bindable() }: { club: Club; look: number; line?: Stops; away?: 'up' | 'down' } = $props();
  const behind = $derived(club.tracks.flatMap((track) => track.behind.map(([at, lines]) => ({ track, at, lines }))));
  /** Up to the month it was. */
  const back = (one: Done) => document.querySelector(`[data-stop="${CSS.escape(one.title.id)}"]`)?.scrollIntoView({ behavior: 'smooth' });
</script>

<Page>
  <Stops label={`${club.name}, from the first month on`} at="top" bind:this={line} bind:away>
    {#if club.done.length}
      {#each club.done.toReversed() as one (one.title.id)}
        <Stop id={one.title.id} says={month(-one.ago, 'short')} passed by="top">
          <Stack gap="section">{#if one.track}<Round club={one.track} />{/if}
          <Section title={`What everyone gave ${one.title.name}`}>
            {#if !one.track}<Thing of={one.title} tall caption={false} />{/if}
            <Quote from={{ name: club.name }} score={mean(one.stars)} art={wideOf(one.title)} line={one.by === YOU ? 'You picked it' : `${one.by} picked it`} />
            {#each Object.entries(one.stars) as [name, stars] (name)}<Quote from={face(name)} {stars} words={one.words[name]} waits={!one.words[name]} />{/each}
          </Section></Stack>
        </Stop>
      {/each}
      <Stop id="done" says="Before" passed by="top"><Section title="Finished together">{#each club.done as one (one.title.id)}<Thing of={one.title} tall line={month(-one.ago)} onclick={() => back(one)} />{/each}</Section></Stop>
    {/if}
    {#if behind.length}<Stop id="weeks" says="Lately" passed by="top"><Section title="The weeks before">{#each behind as { track, at, lines } (`${track.id} ${at}`)}{@const part = track.parts[at - 1]!}
      {#snippet nest()}<Group down><Bubble line={lineOf(lines.at(-1)!)} lines={2} you={face(YOU)} /></Group>{/snippet}
      <Card shape="wide" caption name={track.place(at)} line={part.name ? `${track.now!.name}, ${part.name}` : track.now!.name} art={part.art ?? wideOf(track.now!)} {nest} onclick={() => app.talk(track)} />
    {/each}</Section></Stop>{/if}
    <Stop id="top" full passed><Section title={club.name} alone list="whole"><Feature {club} whole /></Section></Stop>
    <Stop id="now" says="Now" passed by="top"><Stack gap="section">{#each club.tracks as track (track.id)}<Round club={track} />{/each}</Stack></Stop>
    {#if club.nights.length}<Stop id="nights" says="Soon" by="top"><Nights {club} title="When you meet" /></Stop>{/if}
    <Stop id="next" says="Next" by="top"><Stack gap="section"><Next {club} {look} />{#if look !== 3}<Suggested {club} />{/if}</Stack></Stop>
  </Stops>
</Page>
