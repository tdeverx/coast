<!-- Where clubs live in each take: on Friends, on For You, on your profile, or as a way of Home of their own. Around them stands what is there today. -->
<script lang="ts">
  import { Bubble, Button, Card, Deck, Group, Heads, Hero, Page, Section, Stack, Text, World, type CardBadge } from '../../coastal';
  import { app } from './app.svelte';
  import { YOU, and, dated, face, faces, heroOf, lineOf, clubs, month, thing, wallOf, weekday, wideOf, type Club } from './club.svelte';
  import Feature from './Feature.svelte';
  import Nights from './Nights.svelte';
  import Thing from './Thing.svelte';
  const way = $derived(app.way ?? app.take.way), no = $derived(app.way ? 0 : app.take.no);
  const badges = (club: Club): CardBadge[] => [{ id: 'who', label: and(club.others), faces: faces(club.others) }], corners = { 'top-left': ['who'] };
  const on = [['Mira', 'agatha-all-along'], ['Joss', 'gladiator'], ['Theo', 'puss-in-boots'], ['Ana', 'encanto']] as const;
  const progress = ['lanterns', 'book-gideon', 'game-a-short-hike', 'the-gilded-age', 'black-mirror'], picks = ['wildwood', 'book-circe', 'forgotten-island', 'game-gone-home', 'monsters-inc', 'book-cerulean', 'zootopia', 'killjoys'], mood = ['book-howl', 'practical-magic', 'game-submerged', 'book-night-circus', 'casper', 'adventure-time', 'book-dune'];
  /** The club that waits for you the most stands on top of For You. */
  const first = $derived(clubs.find((club) => !club.onTime) ?? clubs[0]!);
  const meet = (club: Club) => (club.next ? `${dated(club.next.days)}, ${club.next.time}` : 'No evening yet');
</script>

{#snippet begin()}<Button icon="plus" label="New club" onclick={() => { app.beside = 'new'; }} />{/snippet}
{#snippet row(title: string, ids: string[])}<Section {title}>{#each ids as id (id)}<Thing of={thing(id)} tall caption={false} />{/each}</Section>{/snippet}
{#snippet watching()}<Section title="Watching now">{#each on as [who, id] (who)}{@const one = thing(id)}<Thing of={one} line={who} badges={[{ id: 'who', label: who, faces: [face(who, true)] }]} {corners} />{/each}</Section>{/snippet}

{#snippet top()}
  {#if no === 2}
    <Hero titles={[heroOf(first.now!, { path: [{ label: first.name, onclick: () => app.open(first) }], facts: [first.due, first.single ? `${first.there(0).length} haven’t seen it` : `You are at ${first.place(first.mine).toLowerCase()}`], story: first.story })]}>
      {#snippet actions()}<Button material="clear" icon={first.now!.kind === 'book' ? 'book' : 'play'} label={first.single || first.through ? 'Play' : first.place(first.mine + 1)} onclick={first.on} /><Button bare material="none" icon="flag" label="Open the club" onclick={() => app.open(first)} /><Button bare material="none" icon="chat" label="Comment" onclick={() => app.talk(first)} />{/snippet}
    </Hero>
  {:else if way === 'for-you'}
    {@const one = thing('lanterns')}<Hero titles={[heroOf(one, { facts: ['Show', String(one.year)], story: one.story, note: 'On your watchlist' })]}>{#snippet actions()}<Button material="clear" icon="play" label="Play" onclick={() => {}} /><Button bare material="none" icon="bookmark" label="Keep for later" onclick={() => {}} />{/snippet}</Hero>
  {:else}
    <Hero titles={[{ id: 'me', name: 'Morgan', face: face(YOU), art: wideOf(thing('wildwood')), facts: ['Since 2026', `${clubs.length} clubs`, '10 friends'] }]}>{#snippet actions()}<Button material="clear" icon="pencil" label="Make it yours" onclick={() => {}} />{/snippet}</Hero>
  {/if}
{/snippet}
{#snippet nest(club: Club)}{@const last = club.heard.at(-1)}{#if last}<Group down><Bubble line={lineOf(last)} lines={2} you={face(YOU)} onclick={() => app.talk(club)} /></Group>{/if}{/snippet}

<Page hero={way && way !== 'for-you' ? undefined : top}>
  {#if no === 1}
    {#if app.look === 'feature'}<Section title="Your clubs" size="large" end={begin}>{#each clubs as club (club.id)}<Feature {club} />{/each}</Section>
    {:else if app.look === 'wall'}<Section title="Your clubs" end={begin}>{#each clubs as club (club.id)}<World as="wall" name={club.name} line={meet(club)} arts={wallOf(club)} onclick={() => app.open(club)} />{/each}</Section>
    {:else}<Section title="Your clubs" end={begin}>{#each clubs as club (club.id)}<Card shape="wide" caption name={club.name} line={meet(club)} art={wideOf(club.now!)} badges={badges(club)} {corners} onclick={() => app.open(club)} />{/each}</Section>{/if}
    {@render watching()}
    {@render row('Most watched between you', picks)}
  {:else if no === 2}
    <Section title="For your clubs" end={begin}>{#each clubs as club (club.id)}<Card shape="wide" caption name={club.name} line={club.due} art={wideOf(club.now!)} badges={[...badges(club), ...(club.onTime ? [{ id: 'done', label: 'You are there', icon: 'check' as const, bare: true }] : [])]} corners={{ ...corners, 'top-right': ['done'] }} onclick={() => app.open(club)} />{/each}</Section>
    <Section title="Progress">{#each progress as id (id)}<Thing of={thing(id)} tall caption={false} />{/each}</Section>
    {@render row('Because you like witches', mood)}
  {:else if no === 3}
    {#snippet add()}<Button icon="plus" label="New list" menu={fresh} />{/snippet}
    {#snippet fresh()}<Button wide icon="list" label="For yourself" onclick={() => {}} /><Button wide icon="friends" label="With friends" onclick={() => { app.beside = 'new'; }} />{/snippet}
    <Section title="With friends" foot end={begin}>{#each clubs as club (club.id)}<Deck name={club.name} line={club.offers.length ? `${club.offers.length} to choose from${club.voted ? '' : ', you haven’t voted'}` : 'Nothing suggested yet'} arts={club.offers.length ? club.ranked.map(({ title }) => title.tall) : [club.now!.tall]} onclick={() => app.open(club)} />{/each}</Section>
    <Section title="Your lists" foot>{#each [['For rainy days', mood], ['With popcorn', picks.toReversed()], ['Read on the train', ['book-annihilation', 'book-circe', 'book-martian']]] as [name, ids] (name)}<Deck name={name as string} line={`${ids.length} titles`} arts={(ids as string[]).map((id) => thing(id).tall)} onclick={() => {}} />{/each}</Section>
    {@render row('Lately', progress)}
  {:else if way === 'upcoming'}
    <Section title="When you meet">{#each clubs.filter(({ next }) => next) as club (club.id)}<Card shape="wide" caption name={meet(club)} line={club.name} art={wideOf(club.next!.title)} onclick={() => app.open(club)} />{/each}</Section>
    {@render row('Coming to your library', picks)}
  {:else if way === 'friends'}
    {@render watching()}
    {@render row('Most watched between you', picks)}
  {:else if way === 'for-you'}
    <Section title="Progress">{#each progress as id (id)}<Thing of={thing(id)} tall caption={false} />{/each}</Section>
    {@render row('Picked for you', picks)}
    {@render row('Because you like witches', mood)}
  {:else}
    {#each clubs as club (club.id)}
      {#snippet says()}<Text role="title">{club.name}</Text><Heads faces={faces(club.others)} /><Text quiet>{club.picked === YOU ? 'Your turn' : `${club.picked}’s ${month(0)}`}</Text>{/snippet}
      {#snippet over()}{@render nest(club)}{/snippet}
      <Section title={club.name} {says} list="whole"><Card across size="large" shape="wide" name={club.now!.name} logo={club.now!.logo} art={wideOf(club.now!)} leads={{ icon: 'flag', label: 'Open the club' }} nest={club.heard.length ? over : undefined} onclick={() => app.open(club)} /></Section>
    {/each}
    <Section title="When you meet">{#each clubs.filter(({ next }) => next) as club (club.id)}<Card shape="wide" caption name={meet(club)} line={club.name} art={wideOf(club.next!.title)} badges={[{ id: 'who', label: and(club.next!.coming), faces: faces(club.next!.coming) }]} {corners} onclick={() => app.open(club)} />{/each}</Section>
  {/if}
</Page>
