<!-- Seven ideas for About at the foot of a title's page, under each other, with how it is now on top. A number shows one where it would stand: under the reviews, over the next row. -->
<script lang="ts">
  import library from 'virtual:library';
  import { Card, Cell, Cells, Dock, Frame, Page, Section, Segmented, Text } from '../../coastal';
  import { full, little, reviews } from './facts';
  import Box from './new/Box.svelte';
  import Joined from './new/Joined.svelte';
  import Open from './new/Open.svelte';
  import Panel from './new/Panel.svelte';
  import Review from './new/Review.svelte';
  import Tile from './new/Tile.svelte';
  import Written from './new/Written.svelte';

  const { still = '', more = [] } = (library ?? {}) as unknown as { still?: string; more?: { id: string; name: string; art: string }[] };
  const ways = [
    { n: '0', name: 'About, as it is now', past: '' },
    { n: '6', name: '6. Joined, with artwork', past: '2, 3, 4 and 5 in one. Past the kit: artwork in About, links inside a sentence, and a small square for a fact.' },
    { n: '7', name: '7. Joined, without artwork', past: 'The same piece on the quiet fill of the review cards. It is also what 6 becomes when there is no still.' },
    { n: '1', name: '1. No panels', past: 'Past the kit: a fact as a label with its value under it. A Cell needs a panel round it and cuts long names off.' },
    { n: '2', name: '2. One panel', past: 'Past the kit: the same facts, on one quiet fill as wide as the page.' },
    { n: '3', name: '3. A row of cards', past: 'Past the kit: a card without a picture. It has the size and fill of the new review cards, so the two could be one piece.' },
    { n: '4', name: '4. Written out', past: 'Past the kit: links inside a sentence. A Link stands on its own today, and that would break the line.' },
    { n: '5', name: '5. The back of the box', past: 'Past the kit: artwork in About, so the foot of the page has some of its colour again.' },
  ];
  const read = () => (ways.some(({ n }) => `#${n}` === location.hash) ? location.hash.slice(1) : 'all');
  let at = $state(read()), much = $state('full');
  const about = $derived(much === 'full' ? full : little);
  const turn = (to: string) => { at = to; history.replaceState(null, '', to === 'all' ? '#all' : `#${to}`); scrollTo(0, 0); };
</script>

{#snippet way(n: string, title: string, past?: string)}
  {#snippet end()}{#if past}<Text role="small" quiet>{past}</Text>{/if}{/snippet}
  {#if n === '0'}
    <Section {title} list>
      <Text as="p" role="read">{about.story}</Text>
      {#if much === 'full'}<Cells label="Ratings"><Cell icon="globe" label="TMDB" value="8.5" href="#go" away /><Cell icon="globe" label="Trakt" value="87%" href="#go" away /><Cell icon="chat" label="Reviews" value="6" opens onclick={() => {}} /></Cells>{/if}
      <Cells label="Details">{#each about.facts as { icon, label, values, line } (label)}<Cell {icon} {label} {line} value={values.slice(0, 2).join(', ')} />{/each}</Cells>
    </Section>
  {:else if n === '3'}<Section {title} {end}><Tile story={about.story} />{#each about.facts as fact (fact.label)}<Tile {fact} />{/each}</Section>
  {:else}<Section {title} {end} list="whole">{#if n === '1'}<Open {about} />{:else if n === '2'}<Panel {about} />{:else if n === '6'}<Joined {about} art={much === 'full' ? still : ''} />{:else if n === '7'}<Joined {about} />{:else if n === '4'}<Written {about} />{:else}<Box {about} art={much === 'full' ? still : ''} />{/if}</Section>{/if}
{/snippet}
{#snippet content()}<Page>
  {#if at === 'all'}{#each ways as { n, name, past } (n)}{@render way(n, name, past)}{/each}
  {:else}
    <Section title="Reviews">{#each reviews as one (one.id)}<Review {one} />{/each}</Section>
    {#key at}{@render way(at, 'About')}{/key}
    <Section title="More like this">{#each more as { id, name, art } (id)}<Card {name} {art} onclick={() => {}} />{/each}</Section>
  {/if}
</Page>{/snippet}
{#snippet start()}<Segmented label="Which take" options={[{ value: 'all', label: 'All' }, { value: '0', label: 'Now' }, ...ways.slice(1).map(({ n }) => ({ value: n, label: n }))]} value={at} onchange={turn} />{/snippet}
{#snippet finish()}<Segmented label="How much is known" options={[{ value: 'full', label: 'Spirited Away' }, { value: 'little', label: 'Little known' }]} value={much} onchange={(to: string) => (much = to)} />{/snippet}
{#snippet bar()}<Dock at="top" {start} end={finish} />{/snippet}

<svelte:window onhashchange={() => (at = read())} />
<Frame {content} {bar} />
