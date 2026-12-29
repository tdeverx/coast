<!-- Ten ideas for a review and a comment on a card, under each other, with how they are now on top. A press opens the conversation in the sidebar, which stays as it is. -->
<script lang="ts">
  import { Bubble, Button, Card, Dock, Edge, Frame, Group, Named, Page, Pill, Rank, Section, Segmented, Side, Stack, Text, Write } from '../../coastal';
  import * as pool from '../row-styles/pool';
  import Beside from './new/Beside.svelte';
  import Landed from './new/Landed.svelte';
  import Lines from './new/Lines.svelte';
  import Opens from './new/Opens.svelte';
  import Paper from './new/Paper.svelte';
  import Spoken from './new/Spoken.svelte';
  import Stars from './new/Stars.svelte';
  import Under from './new/Under.svelte';
  import { episodes, line, reviews, shared, show, starsOf, still, wait, type Comment, type Review } from './said';

  const read = () => (Number(location.hash.slice(1)) > 5 || location.hash === '#comments' ? 'comments' : 'reviews');
  let part = $state(read()), reading = $state.raw<{ name: string; lines: Comment[]; place?: string }>(), opened = $state('r1'), room = $state(0);
  const all = episodes.flatMap(({ comments }) => comments), first = episodes[0]!;
  const talk = () => { reading = { name: show.name, lines: all }; };
  const review = (one: Review) => { reading = { name: `${one.title.name}, ${starsOf(one.stars)}`, lines: [{ id: one.id, from: one.from, text: one.words ?? wait, at: 0 }] }; };
  const more = $derived(reading?.lines ?? []);
  const close = () => { reading = undefined; };
  const turn = (to: string) => { part = to as typeof part; scrollTo(0, 0); };
</script>

{#snippet bubble(one: Comment, open: () => void)}<Bubble line={line(one)} lines={2} onclick={open} />{/snippet}
{#snippet theirs()}
  <Section title="Reviews, as they are now">{#each reviews as one (one.id)}
    {#snippet nest()}<Bubble line={{ id: one.id, text: one.words!, from: one.from }} lines={3} onclick={() => review(one)} />{/snippet}
    <Card shape="wide" name={one.title.name} art={still(one.title)} caption line={`${one.from.name} · ${one.words ? starsOf(one.stars) : wait}`} nest={one.words ? nest : undefined}
      badges={[{ id: 'who', faces: [one.from], label: one.from.name }, { id: 'stars', icon: 'star', on: true, label: String(one.stars) }]} corners={{ 'top-left': ['who'], 'top-right': ['stars'] }} onclick={() => review(one)} />
  {/each}</Section>
  <Section title="1. The words are the card" mark="1">{#each reviews as one (one.id)}<Paper {one} onclick={() => review(one)} />{/each}</Section>
  <Section title="2. Words under the picture" mark="2">{#each reviews as one (one.id)}
    {#snippet card()}<Card shape="wide" name={one.title.name} art={still(one.title)} caption="inside" onclick={() => review(one)} />{/snippet}
    <Under {card}><Stars stars={one.stars} /><Text role="read" lines={3} quiet={!one.words}>{one.words ?? wait}</Text><Named name={one.title.name} by={{ ...one.from, did: 'Reviewed it' }} under /></Under>
  {/each}</Section>
  <Section title="3. The score first" mark="3">{#each reviews as one (one.id)}
    <Rank place={String(one.stars)} art={still(one.title)} label={one.from.name}><Card name={one.title.name} art={pool.tallOf(one.title)} onclick={() => review(one)} /></Rank>
  {/each}</Section>
  <Section title="4. Opens like a cover" mark="4">{#each reviews as one (one.id)}<Opens {one} open={opened === one.id} onclick={() => { if (opened === one.id) review(one); else opened = one.id; }} />{/each}</Section>
  <Section title="5. Where everyone landed" mark="5" list="whole"><Landed all={shared} onclick={() => { reading = { name: shared[0]!.title.name, lines: shared.map((one) => ({ id: one.id, from: one.from, text: one.words ?? starsOf(one.stars), at: 0 })) }; }} /></Section>
{/snippet}
{#snippet spoken()}
  <Section title="Comments, as they are now" list="whole">
    {#snippet nest()}<Group down>{@render bubble(all.at(-2)!, talk)}</Group>{/snippet}
    <Card size="large" shape="wide" across name={show.name} logo={show.logo ?? undefined} art={still(show)} leads={{ icon: 'info', label: 'Learn more' }} {nest} onclick={talk} />
  </Section>
  <Section title="6. Said like a subtitle" mark="6">{#each episodes as episode (episode.n)}<Stack gap="tight"><Spoken {episode} as="spoken" onclick={talk} /></Stack>{/each}</Section>
  <Section title="7. At its minute" mark="7" list="whole"><Spoken episode={first} as="line" onclick={talk} /></Section>
  <Section title="8. Beside the picture" mark="8" list="whole">
    {#snippet card()}<Card size="large" shape="wide" across name={show.name} logo={show.logo ?? undefined} art={still(show)} onclick={talk} />{/snippet}
    <Beside {card}><Stack><Group down>{#each all.slice(2, 6) as one (one.id)}{@render bubble(one, talk)}{/each}</Group><Write hint="Say something" onsend={() => true} /></Stack></Beside>
  </Section>
  <Section title="9. Under each episode" mark="9">{#each episodes as { n, name, art, comments } (n)}
    {#snippet card()}<Card shape="wide" {name} {art} caption="inside" line={`Episode ${n}`} onclick={talk} />{/snippet}
    <Under {card}><Group down>{#each comments as one (one.id)}{@render bubble(one, talk)}{/each}</Group></Under>
  {/each}</Section>
  <Section title="10. One line each" mark="10" list>{#each episodes as { n, art, comments } (n)}{#each comments as { id, from, text, at } (id)}<Lines {from} {text} {art} place={`${from.name}, episode ${n}, ${at} min in`} onclick={talk} />{/each}{/each}</Section>
{/snippet}
{#snippet content()}<Page>{#if part === 'reviews'}{@render theirs()}{:else}{@render spoken()}{/if}</Page>{/snippet}

{#snippet start()}<Segmented label="Which cards" options={[{ value: 'reviews', label: 'Reviews', icon: 'star' }, { value: 'comments', label: 'Comments', icon: 'chat' }]} value={part} onchange={turn} />{/snippet}
{#snippet bar()}<Dock at="top" {start} />{/snippet}
{#snippet blur()}<Edge at="right" shade shown={!!reading} />{/snippet}
{#snippet hub()}<Side label="Comments" open={!!reading} onclose={close}><Stack><Text as="h2" role="title">{reading?.name}</Text><Group down>{#each more as one (one.id)}<Bubble line={line(one)} />{/each}</Group><Write hint="Answer" onsend={() => true} /></Stack></Side>{/snippet}
{#snippet pill()}<Pill you={{ name: 'Morgan' }} label="Close" pressed={!!reading} onclick={close} bind:width={room}>{#snippet beside(connected)}<Button bare icon="close" label="Close" {connected} onclick={close} />{/snippet}</Pill>{/snippet}

<svelte:window onhashchange={() => (part = read())} />
<Frame {content} {bar} {blur} {hub} {pill} />
