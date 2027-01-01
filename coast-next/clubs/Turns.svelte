<!-- 5. Everyone has a month and picks for all. The one whose month it is stands on top, then the year so far, each month with what it was and what everyone gave it. -->
<script lang="ts">
  import { Button, Card, Hero, Page, Quote, Rank, Section, Text } from '../../coastal';
  import { app } from './app.svelte';
  import { YOU, face, faces, heroOf, mean, month, savedFor, wideOf, type Club } from './club.svelte';
  import Nights from './Nights.svelte';
  import Round from './Round.svelte';
  import Thing from './Thing.svelte';
  let { club }: { club: Club } = $props();
  const whose = (name: string, by: number) => (name === YOU ? `Your ${month(by)}` : `${name}’s ${month(by)}`);
  /** After this one it is you, then the others in the order they came. */
  const turns = $derived([club.picked, YOU, ...club.who.filter((name) => name !== YOU && name !== club.picked)].filter((name, i, all) => all.indexOf(name) === i));
  const best = $derived(club.done.toSorted((a, b) => Number(mean(b.stars)) - Number(mean(a.stars)))[0]);
  const gave = $derived(best ? Object.entries(best.stars) : []);
</script>

{#snippet hero()}
  <Hero titles={[heroOf(club.now!, { face: face(club.picked), path: [whose(club.picked, 0), club.name], facts: [club.due, club.single ? club.rhythm : `You are at ${club.place(club.mine).toLowerCase()}`], story: club.story })]}>
    {#snippet actions()}{#if !club.through}<Button material="clear" icon="check" label={club.single ? 'I’ve seen it' : `I’m at ${club.place(club.mine + 1).toLowerCase()}`} onclick={club.on} />{/if}<Button bare material="none" icon="chat" label="Comment" onclick={() => app.talk(club)} /><Button bare material="none" icon="friends" label="Who is in it" onclick={() => { app.beside = 'people'; }} />{/snippet}
  </Hero>
{/snippet}
<Page {hero}>
  <Section title="Whose turn">{#each turns as name, i (name)}<Card shape="circle" size="small" {name} art={face(name).art} caption line={i ? month(i) : 'Now'} onclick={() => { app.beside = 'people'; }} />{/each}</Section>
  <Round {club} />
  <Section title={club.yours ? `Your ${month(1)} is ${club.yours.name}` : `${month(1)} is yours, so pick something`}>{#each savedFor(club) as one (one.id)}{@const is = club.yours?.id === one.id}<Thing of={one} tall line={one.by ?? (one.year ? String(one.year) : undefined)} picked={is} onclick={() => { club.yours = is ? undefined : one; }} />{/each}</Section>
  <Nights {club} />
  {#if club.done.length}<Section title="The months before">{#each club.done as one (one.title.id)}<Rank place={month(-one.ago, 'short')} label={one.by === YOU ? 'Yours' : one.by} art={wideOf(one.title)}><Thing of={one.title} tall line={`${mean(one.stars)} stars`} badges={[{ id: 'by', label: one.by, faces: [face(one.by)] }]} corners={{ 'top-left': ['by'] }} /></Rank>{/each}</Section>{/if}
  {#if best}<Section title={`What everyone gave ${best.title.name}`}><Quote from={{ name: club.name }} score={mean(best.stars)} art={wideOf(best.title)} line="Your favourite so far" />{#each gave as [name, stars] (name)}<Quote from={face(name)} {stars} words={best.word?.[0] === name ? best.word[1] : undefined} waits={best.word?.[0] !== name} />{/each}</Section>{/if}
</Page>
