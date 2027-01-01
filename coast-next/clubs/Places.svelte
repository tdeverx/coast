<!-- Home around the clubs: they begin in Friends, as feature cards on top. For You and Upcoming stand beside it, as they are today. -->
<script lang="ts">
  import { Button, Card, Hero, Page, Section } from '../../coastal';
  import { app } from './app.svelte';
  import { clubs, dated, face, heroOf, thing, wideOf } from './club.svelte';
  import Feature from './Feature.svelte';
  import Thing from './Thing.svelte';
  const on = [['Mira', 'agatha-all-along'], ['Joss', 'gladiator'], ['Theo', 'puss-in-boots'], ['Ana', 'encanto']] as const;
  const progress = ['lanterns', 'book-gideon', 'game-a-short-hike', 'the-gilded-age', 'black-mirror'], picks = ['wildwood', 'book-circe', 'forgotten-island', 'game-gone-home', 'monsters-inc', 'book-cerulean', 'zootopia', 'killjoys'], mood = ['book-howl', 'practical-magic', 'game-submerged', 'book-night-circus', 'casper', 'adventure-time', 'book-dune'];
  const first = thing('lanterns');
</script>

{#snippet begin()}<Button icon="plus" label="New club" onclick={() => { app.beside = 'new'; }} />{/snippet}
{#snippet row(title: string, ids: string[])}<Section {title}>{#each ids as id (id)}<Thing of={thing(id)} tall caption={false} />{/each}</Section>{/snippet}
{#snippet top()}<Hero titles={[heroOf(first, { facts: ['Show', String(first.year)], story: first.story, note: 'On your watchlist' })]}>{#snippet actions()}<Button material="clear" icon="play" label="Play" onclick={() => {}} /><Button bare material="none" icon="bookmark" label="Keep for later" onclick={() => {}} />{/snippet}</Hero>{/snippet}

<Page hero={app.way === 'for-you' ? top : undefined}>
  {#if app.way === 'friends'}
    <Section title="Your clubs" size="large" end={begin}>{#each clubs as club (club.id)}<Feature {club} />{/each}</Section>
    <Section title="Watching now">{#each on as [who, id] (who)}<Thing of={thing(id)} line={who} badges={[{ id: 'who', label: who, faces: [face(who, true)] }]} corners={{ 'top-left': ['who'] }} />{/each}</Section>
    {@render row('Most watched between you', picks)}
  {:else if app.way === 'upcoming'}
    <Section title="When you meet">{#each clubs.filter(({ next }) => next) as club (club.id)}<Card shape="wide" caption name={`${dated(club.next!.days)}, ${club.next!.time}`} line={club.name} art={wideOf(club.next!.title)} onclick={() => app.open(club)} />{/each}</Section>
    {@render row('Coming to your library', picks)}
  {:else}
    {@render row('Progress', progress)}
    {@render row('Picked for you', picks)}
    {@render row('Because you like witches', mood)}
  {/if}
</Page>
