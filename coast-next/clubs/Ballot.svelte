<!-- 3. A list that belongs to all of them. What is in front leads the page, with why it was suggested, and a press on any other changes that. -->
<script lang="ts">
  import { Bubble, Button, Card, Group, Hero, Page, Section, Stack, Text } from '../../coastal';
  import { app } from './app.svelte';
  import Chats from './Chats.svelte';
  import { YOU, and, face, faces, heroOf, shapeOf, weekday, wideOf, type Club, type Offer } from './club.svelte';
  import Finished from './Finished.svelte';
  import Round from './Round.svelte';
  import Thing from './Thing.svelte';
  import Votes from './Votes.svelte';
  let { club }: { club: Club } = $props();
  const first = $derived(club.ranked[0]), second = $derived(club.ranked[1]), still = $derived(club.who.filter((name) => !club.offers.some(({ votes }) => votes.includes(name))));
  const lead = $derived(first && second ? first.votes.length - second.votes.length : 0);
  const has = (offer: Offer) => offer.votes.includes(YOU);
</script>

{#snippet hero()}
  {#if first}
    <Hero titles={[heroOf(first.title, { path: `${club.name} is choosing`, facts: [lead ? `Ahead by ${lead}` : 'Level with another one', `${first.votes.length} of ${club.who.length} want it`, still.length ? `${still.length} still to vote` : 'Everyone has voted'], story: first.why && `${first.by}: “${first.why}”` })]}>
      {#snippet actions()}<Button material="clear" icon="thumbsUp" label="Vote for it" pressed={has(first)} whenOn={{ label: 'You voted for it' }} onclick={() => club.vote(first)} /><Button bare material="none" icon="plus" label="Suggest something" onclick={() => { app.beside = 'offer'; }} /><Chats {club} /><Button bare material="none" icon="friends" label="Who is in it" onclick={() => { app.beside = 'people'; }} />{/snippet}
    </Hero>
  {:else}
    <Hero titles={[heroOf(club.now!, { path: club.name, facts: ['Nothing suggested yet'], story: 'The first thing anyone suggests stands here.' })]}>{#snippet actions()}<Button material="clear" icon="plus" label="Suggest something" onclick={() => { app.beside = 'offer'; }} />{/snippet}</Hero>
  {/if}
{/snippet}
<Page {hero}>
  {#if club.offers.length}
    <Votes {club} title="Everyone’s votes" />
    <Section title="Why this one">{#each club.ranked.filter(({ why }) => why) as offer (offer.title.id)}
      {#snippet nest()}<Group down><Bubble line={{ id: offer.title.id, text: offer.why, from: offer.by === YOU ? undefined : face(offer.by) }} lines={2} you={face(YOU)} onclick={() => club.vote(offer)} /></Group>{/snippet}
      <Card shape="wide" caption name={offer.title.name} line={offer.by === YOU ? 'You suggested it' : `${offer.by} suggested it`} art={wideOf(offer.title)} {nest} badges={[{ id: 'mine', label: 'Your vote', icon: 'thumbsUp', asks: !has(offer) }]} corners={{ 'top-right': ['mine'] }} onclick={() => club.vote(offer)} />
    {/each}</Section>
  {/if}
  <Section title="On it now"><Card shape="wide" caption name={club.now!.name} line={club.due} art={wideOf(club.now!)} badges={[{ id: 'who', label: and(club.others), faces: faces(club.others) }]} corners={{ 'top-left': ['who'] }} onclick={() => app.talk(club)} /></Section>
  <Finished {club} />
</Page>
