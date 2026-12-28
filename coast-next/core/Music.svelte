<!-- An album with its songs, or someone who makes them. A press on a song plays the album from there on, and one on what plays holds it. -->
<script lang="ts">
  import { Button, Card, Cell, Cells, Deck, Hero, Page, Rank, Section, clock } from '../../coastal';
  import { useCore } from './core.svelte';
  import { albumHero, artistHero } from './heroes';
  import { albumOf, full, lead, makerOf, makersHere, plays as counts, recordsOf, songsOf, workAlbum } from './media';
  import { usePlays } from './plays.svelte';
  import Work from './Work.svelte';
  let { as, id }: { as: 'album' | 'artist'; id?: string } = $props();
  const core = useCore(), plays = usePlays(), covered = $derived(plays.playback.whole);
  const album = $derived(albumOf(id)), songs = $derived(songsOf(album)), on = $derived(plays.of(album.id));
  const maker = $derived(as === 'album' ? makersHere.find(({ name }) => name === album.by)! : id ? makerOf(id) : lead), records = $derived(recordsOf(maker.name));
  const others = $derived(records.filter((one) => one.id !== album.id));
  /** Songs with how often they were played. Only one of them has real names. */
  const most = $derived((maker.id === lead.id ? counts : songsOf(records.find(({ single }) => !single) ?? records[0]!).slice(0, 8).map(({ name }, i): [string, number] => [name, 96 - i * 11])).map(([name, many], i) => ({ name, many, album: records[i % records.length]! })));
</script>

{#snippet actions()}
  {#if as === 'album'}<Button material="clear" icon={on === 'now' ? 'pause' : 'play'} label={on === 'now' ? 'Pause' : 'Play'} onclick={() => plays.press(album.id, () => plays.hear(album))} /><Button bare material="none" icon="shuffle" label="Shuffle" onclick={() => plays.hear(album, 3)} />
  {:else}<Button material="clear" icon="play" label="Play" onclick={() => plays.hear(records[0]!)} /><Button bare material="none" icon="shuffle" label="Shuffle" onclick={() => plays.hear(records.at(-1)!, 2)} />{/if}
  <Button bare material="none" icon="heart" label="Love it" onclick={() => {}} />
{/snippet}
{#snippet hero()}<Hero {covered} {actions} titles={[as === 'album' ? albumHero(album) : artistHero(maker)]} />{/snippet}

<Page {hero}>
  {#if as === 'album'}
    <Section title="Songs" list><Cells label="Songs">{#each songs as { name, length }, i (i)}<Cell number={i + 1} label={name} value={clock(length)} plays={plays.of(album.id, i)} onclick={() => plays.press(album.id, () => plays.hear(album, i), i)} />{/each}</Cells></Section>
    {#if others.length}<Section title={`More from ${album.by}`} href={`#artist-${maker.id}`} steps>{#each others as one (one.id)}<Work work={workAlbum(one, String(one.year))} />{/each}</Section>{/if}
    <Section title="Goes well after it" foot steps>{#each full.filter(({ by }) => by !== album.by).slice(3, 11) as one (one.id)}<Deck as="record" name={one.name} line={one.by} arts={[one.art]} onclick={() => core.openWork('album', one.id)} />{/each}</Section>
  {:else}
    <Section title="What you play most" high={4} steps>{#each most as { name, many, album }, i (name)}<Rank as="line" place={i + 1}><Card place="side" shape="square" {name} caption line={`${many} plays`} art={album.art} onclick={() => plays.hear(album)} /></Rank>{/each}</Section>
    <Section title="Every record, newest first" steps>{#each records as one, i (one.id)}{#snippet card()}<Work work={workAlbum(one, one.single ? 'Single' : 'Album')} />{/snippet}{#if one.year !== records[i - 1]?.year}<Rank place={`’${String(one.year).slice(2)}`} art={one.art}>{@render card()}</Rank>{:else}{@render card()}{/if}{/each}</Section>
    <Section title="If you like them" steps>{#each makersHere.filter((one) => one.id !== maker.id && one.art) as { id, name, art } (id)}<Card shape="circle" caption {name} {art} onclick={() => core.go({ page: 'artist', id })} />{/each}</Section>
  {/if}
</Page>
